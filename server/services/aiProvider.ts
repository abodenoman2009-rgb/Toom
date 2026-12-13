import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getServerConfig } from '../config/env.ts';
import { buildRafiqSystemInstruction } from '../../packages/shared/rafiqLogic.ts';
import type {
  AiModelChoice,
  ExtractedMemoryCandidate,
  MemoryItemDTO,
  MessageModality,
  PreferredLanguage,
} from '../../packages/shared/types.ts';

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
  modality: MessageModality;
}

export interface StreamChatParams {
  modelChoice: AiModelChoice;
  ollamaModel?: string;
  messages: ChatTurnInput[];
  preferredLanguage: PreferredLanguage;
  preferredName?: string;
  memories?: MemoryItemDTO[];
  isVoiceMode: boolean;
}

export interface StreamChatChunk {
  text?: string;
  inputTokens?: number;
  outputTokens?: number;
  provider: 'gemini' | 'ollama';
  model: string;
}

const ALLOWED_GEMINI_FREE_MODELS = new Set<AiModelChoice>([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

export class GeminiConfigError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export const GEMINI_MISSING_KEY_MESSAGE =
  'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets (or .env / .env.local), or switch to local Ollama in Settings.';

let cachedClientKey = '';
let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const { geminiApiKey } = getServerConfig();
  if (!geminiApiKey) {
    throw new GeminiConfigError(503, 'GEMINI_KEY_MISSING', GEMINI_MISSING_KEY_MESSAGE);
  }
  if (!cachedClient || cachedClientKey !== geminiApiKey) {
    cachedClient = new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedClientKey = geminiApiKey;
  }
  return cachedClient;
}

export async function checkOllamaReachable(): Promise<boolean> {
  const { ollamaBaseUrl } = getServerConfig();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${ollamaBaseUrl.replace(/\/$/, '')}/api/tags`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function* streamCompanionChat(
  params: StreamChatParams,
): AsyncGenerator<StreamChatChunk, void, unknown> {
  const systemInstruction = buildRafiqSystemInstruction({
    preferredLanguage: params.preferredLanguage,
    preferredName: params.preferredName,
    memories: params.memories,
    recentMessages: params.messages.slice(-6),
    isVoiceMode: params.isVoiceMode,
  });

  const recentTurns = params.messages.slice(-20);

  if (params.modelChoice === 'ollama') {
    const { ollamaBaseUrl } = getServerConfig();
    const ollamaModel = (params.ollamaModel || 'llama3.2').trim() || 'llama3.2';
    const response = await fetch(`${ollamaBaseUrl.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        stream: true,
        messages: [
          { role: 'system', content: systemInstruction },
          ...recentTurns.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    });

    if (!response.ok || !response.body) {
      throw new Error(`Ollama server unavailable (${response.status}). Make sure Ollama is running locally.`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const parsed = JSON.parse(trimmed) as {
            message?: { content?: string };
            prompt_eval_count?: number;
            eval_count?: number;
          };
          if (parsed.message?.content) {
            yield {
              text: parsed.message.content,
              inputTokens: parsed.prompt_eval_count,
              outputTokens: parsed.eval_count,
              provider: 'ollama',
              model: ollamaModel,
            };
          }
        } catch {
          // ignore partial NDJSON lines
        }
      }
    }
    return;
  }

  const ai = getGeminiClient();
  const model = ALLOWED_GEMINI_FREE_MODELS.has(params.modelChoice)
    ? params.modelChoice
    : 'gemini-4-hydrogen';

  const thinkingLevel =
    model === 'gemini-3.5-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;

  const contents = recentTurns.map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content }],
  }));

  try {
    const stream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel },
      },
    });

    for await (const chunk of stream) {
      const usage = chunk.usageMetadata;
      yield {
        text: chunk.text || undefined,
        inputTokens: usage?.promptTokenCount,
        outputTokens: usage?.candidatesTokenCount,
        provider: 'gemini',
        model,
      };
    }
  } catch (err) {
    if (err instanceof GeminiConfigError) {
      throw err;
    }
    const rawMsg = err instanceof Error ? err.message : String(err || '');
    if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED|invalid api key/i.test(rawMsg)) {
      throw new GeminiConfigError(
        503,
        'GEMINI_KEY_INVALID',
        'GEMINI_API_KEY appears invalid or unauthorized. Please check GEMINI_API_KEY in Settings > Secrets (or .env / .env.local).',
      );
    }
    throw err;
  }
}

export async function extractMemoryCandidates(
  userMessage: string,
  assistantReply: string,
  existingMemories: MemoryItemDTO[],
  modelChoice: AiModelChoice = 'gemini-3.5-flash-lite',
): Promise<ExtractedMemoryCandidate[]> {
  if (modelChoice === 'ollama' || !getServerConfig().geminiApiKey) {
    return [];
  }

  const ai = getGeminiClient();
  const existingList = existingMemories
    .slice(0, 20)
    .map((m) => `- ${m.content}`)
    .join('\n');

  const prompt = `Analyze this user turn and extract AT MOST 1-2 durable personal facts, goals, preferences, or active projects that the user explicitly shared and might want remembered.
NEVER extract passwords, PINs, API keys, phone numbers, card numbers, or casual small talk.
Skip anything already covered here:
${existingList || '(none)'}

User said: "${userMessage.slice(0, 1200)}"
Assistant replied: "${assistantReply.slice(0, 700)}"

Return [] if nothing durable should be suggested.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            category: {
              type: Type.STRING,
              enum: ['preference', 'goal', 'project', 'fact', 'style'],
            },
            content: { type: Type.STRING },
            keywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            importance: {
              type: Type.STRING,
              enum: ['low', 'medium', 'high'],
            },
          },
          required: ['category', 'content', 'keywords', 'importance'],
        },
      },
    },
  });

  try {
    const raw = (response.text ?? '[]').trim();
    const parsed = JSON.parse(raw) as ExtractedMemoryCandidate[];
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 2);
  } catch {
    return [];
  }
}
