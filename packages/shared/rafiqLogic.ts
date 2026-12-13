import type {
  AppLanguage,
  BrowserVoiceOption,
  ChatMessageDTO,
  MemoryItemDTO,
  PreferredLanguage,
} from './types.ts';

export function detectPrimaryLanguage(text: string): AppLanguage {
  const arabicChars = (text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g) || []).length;
  const latinChars = (text.match(/[A-Za-z]/g) || []).length;
  if (arabicChars === 0 && latinChars > 0) return 'en';
  if (arabicChars >= latinChars) return 'ar';
  return 'en';
}

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function semanticMemorySearch(
  memories: MemoryItemDTO[],
  query: string,
  maxResults = 6,
): MemoryItemDTO[] {
  const consented = memories.filter((m) => m.consentConfirmed);
  if (!consented.length) return [];

  const normalizedQuery = normalizeSearchText(query);
  const queryTokens = normalizedQuery.split(' ').filter((token) => token.length >= 2);

  const importanceWeight: Record<MemoryItemDTO['importance'], number> = {
    high: 3,
    medium: 2,
    low: 1,
  };

  if (queryTokens.length === 0) {
    return [...consented]
      .sort((a, b) => {
        const diff = importanceWeight[b.importance] - importanceWeight[a.importance];
        return diff !== 0 ? diff : b.updatedAtMs - a.updatedAtMs;
      })
      .slice(0, maxResults);
  }

  const scored = consented.map((memory) => {
    const normalizedContent = normalizeSearchText(memory.content);
    const normalizedKeywords = memory.keywords.map(normalizeSearchText).join(' ');
    let score = importanceWeight[memory.importance] * 0.5;

    for (const token of queryTokens) {
      if (normalizedContent.includes(token)) score += 3;
      if (normalizedKeywords.includes(token)) score += 4;
    }
    if (normalizedContent.includes(normalizedQuery) && normalizedQuery.length > 3) {
      score += 5;
    }

    return { memory, score };
  });

  return scored
    .sort((a, b) => b.score - a.score || b.memory.updatedAtMs - a.memory.updatedAtMs)
    .slice(0, maxResults)
    .map((item) => item.memory);
}

const SENSITIVE_PATTERNS: RegExp[] = [
  /\b(?:\d[ -]*?){13,19}\b/, // card numbers
  /\b(?:cvv|cvc|pin|password|passcode|secret\s*key|api[_ -]?key|token|bearer)\b\s*[:=]?\s*\S+/i,
  /(?:كلمة\s*(?:المرور|السر)|الرقم\s*السري|رقم\s*البطاقة|رمز\s*الحماية|مفتاح\s*api)/i,
  /AIza[0-9A-Za-z_-]{20,}/,
  /sk-[0-9A-Za-z]{20,}/,
  /ghp_[0-9A-Za-z]{20,}/,
];

export function sanitizeSensitiveMemory(content: string): {
  safe: boolean;
  reason?: string;
} {
  const trimmed = content.trim();
  if (!trimmed) {
    return { safe: false, reason: 'Empty memory content' };
  }
  if (trimmed.length > 500) {
    return { safe: false, reason: 'Memory item must be 500 characters or fewer.' };
  }
  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        safe: false,
        reason: 'Sensitive credentials, passwords, or payment details cannot be saved to memory.',
      };
    }
  }
  return { safe: true };
}

export function clampSpeechParameters(speed: number, pitch: number, volume: number): {
  voiceSpeed: number;
  voicePitch: number;
  voiceVolume: number;
} {
  const safeSpeed = Number.isFinite(speed) ? Math.min(1.8, Math.max(0.6, speed)) : 1.0;
  const safePitch = Number.isFinite(pitch) ? Math.min(1.4, Math.max(0.7, pitch)) : 1.0;
  const safeVolume = Number.isFinite(volume) ? Math.min(1.0, Math.max(0.0, volume)) : 1.0;
  return {
    voiceSpeed: Math.round(safeSpeed * 100) / 100,
    voicePitch: Math.round(safePitch * 100) / 100,
    voiceVolume: Math.round(safeVolume * 100) / 100,
  };
}

export function generateConversationTitle(firstMessage: string, lang: AppLanguage): string {
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return lang === 'en' ? 'New Conversation' : 'محادثة جديدة';
  }
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 42).trim()}…`;
}

export function selectPreferredMaleVoice(
  voices: BrowserVoiceOption[],
  preferredLanguage: PreferredLanguage,
  preferredVoiceUri?: string,
): BrowserVoiceOption | null {
  if (!voices.length) return null;

  if (preferredVoiceUri) {
    const exact = voices.find((v) => v.voiceURI === preferredVoiceUri);
    if (exact) return exact;
  }

  const targetLangPrefix = preferredLanguage === 'en' ? 'en' : 'ar';
  const langMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(targetLangPrefix));
  const pool = langMatches.length > 0 ? langMatches : voices;

  const malePick = pool.find((v) => v.isMaleHeuristic);
  if (malePick) return malePick;

  const fallbackMale = voices.find((v) => v.isMaleHeuristic);
  return fallbackMale || pool[0] || voices[0];
}

export function isLikelyMaleVoiceName(name: string): boolean {
  const lower = name.toLowerCase();
  const femaleHints = ['female', 'woman', 'samantha', 'victoria', 'laila', 'salma', 'mariam', 'zeina', 'zira', 'heda', 'fatima', 'noura', 'amina', 'sara', 'karen', 'moira', 'tessa'];
  if (femaleHints.some((hint) => lower.includes(hint))) return false;

  const maleHints = ['male', 'man', 'majed', 'tarik', 'naayf', 'hamed', 'bassam', 'daniel', 'alex', 'david', 'mark', 'george', 'aaron', 'arthur', 'omar', 'zayd', 'rami', 'guy', 'andrew', 'ryan', 'christopher'];
  return maleHints.some((hint) => lower.includes(hint));
}

export interface SystemInstructionParams {
  preferredLanguage: PreferredLanguage;
  preferredName?: string;
  memories?: MemoryItemDTO[];
  recentMessages?: Pick<ChatMessageDTO, 'role' | 'content' | 'modality'>[];
  isVoiceMode?: boolean;
}

export function buildRafiqSystemInstruction(params: SystemInstructionParams): string {
  const {
    preferredLanguage,
    preferredName,
    memories = [],
    recentMessages = [],
    isVoiceMode = false,
  } = params;

  const languageRule =
    preferredLanguage === 'ar'
      ? 'Default to clear, natural Modern Standard Arabic with warm conversational ease; understand Arabic dialects seamlessly, and reply in English when the user speaks or writes in English.'
      : preferredLanguage === 'en'
      ? 'Respond in clear, warm, natural English unless the user addresses you in Arabic.'
      : 'Mirror the user language (Arabic or English), defaulting to clear Arabic when ambiguous.';

  const modeRule = isVoiceMode
    ? 'The user is currently using VOICE mode (Web Speech recognition + SpeechSynthesis). Keep responses natural to hear aloud: concise (2-5 clear sentences unless detail is requested), avoid markdown symbols (*, #, ```) and raw URLs so spoken speech sounds fluent and calm.'
    : 'The user is in integrated text-and-voice chat. Structure longer explanations clearly while keeping a warm, natural companion tone.';

  const nameRule = preferredName?.trim()
    ? `The user prefers to be called "${preferredName.trim()}". Use their name warmly when fitting without overusing it.`
    : '';

  const memoryBlock =
    memories.length > 0
      ? `\nApproved Personal Memories (use naturally without reciting mechanically):\n${memories
          .slice(0, 8)
          .map((m) => `- [${m.category}] ${m.content}`)
          .join('\n')}`
      : '';

  const recentBlock =
    recentMessages.length > 0
      ? `\nRecent turns for continuity across text and voice:\n${recentMessages
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'User' : 'Rafiq'} (${m.modality}): ${m.content.slice(0, 260)}`)
          .join('\n')}`
      : '';

  return [
    'You are "Rafiq" (رفيق), a personal AI companion with the persona of a smart, calm, respectful, warm, and well-spoken young man.',
    'Core principles:',
    '- Speak naturally and empathetically like a thoughtful friend, never robotic or repetitive.',
    '- Understand feelings warmly without ever claiming to be a biological human.',
    '- Joke lightly when appropriate and stay clear, structured, and helpful for advice, learning, or coding.',
    languageRule,
    modeRule,
    nameRule,
    memoryBlock,
    recentBlock,
  ]
    .filter(Boolean)
    .join('\n');
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters.' };
  }
  if (password.length > 128) {
    return { valid: false, reason: 'Password is too long.' };
  }
  const hasLetter = /[A-Za-z\u0600-\u06FF]/.test(password);
  const hasDigit = /\d/.test(password);
  if (!hasLetter || !hasDigit) {
    return { valid: false, reason: 'Password must contain at least one letter and one number.' };
  }
  return { valid: true };
}
