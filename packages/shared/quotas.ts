import type { AiModelChoice, DailyQuotaSnapshot } from './types.ts';

export interface FreeTierQuotaLimits {
  dailyMessages: number;
  dailyAiRequests: number;
  dailyVoiceSeconds: number;
}

export const DEFAULT_FREE_LIMITS: FreeTierQuotaLimits = {
  dailyMessages: 60,
  dailyAiRequests: 80,
  dailyVoiceSeconds: 1800,
};

export interface ModelDescriptor {
  id: AiModelChoice;
  labelAr: string;
  labelEn: string;
  provider: 'gemini' | 'ollama';
  tierNoteAr: string;
  tierNoteEn: string;
  isFreeTier: true;
}

export const FREE_MODELS: ModelDescriptor[] = [
  {
    id: 'gemini-4-hydrogen',
    labelAr: 'Gemini 4 Hydrogen (خطة مجانية)',
    labelEn: 'Gemini 4 Hydrogen (Free Tier)',
    provider: 'gemini',
    tierNoteAr: 'متوازن وسريع للمحادثة العربية والإنجليزية ضمن حصة Gemini المجانية.',
    tierNoteEn: 'Balanced quality for Arabic & English within Gemini API free tier.',
    isFreeTier: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    labelAr: 'Gemini Flash Lite (أخف وأوفر للحصة)',
    labelEn: 'Gemini Flash Lite (Lightest Quota)',
    provider: 'gemini',
    tierNoteAr: 'استهلاك أقل للحصة المجانية للردود السريعة واليومية.',
    tierNoteEn: 'Lower quota consumption for quick everyday turns.',
    isFreeTier: true,
  },
  {
    id: 'ollama',
    labelAr: 'Ollama محلي (مفتوح المصدر 100%)',
    labelEn: 'Ollama Local (100% Open Source)',
    provider: 'ollama',
    tierNoteAr: 'تشغيل مجاني بالكامل على جهازك دون حدود سحابية عند تشغيل خادم Ollama.',
    tierNoteEn: 'Unlimited local inference on your own hardware when Ollama is running.',
    isFreeTier: true,
  },
];

export function evaluateQuotaSnapshot(
  counts: {
    messagesUsedToday: number;
    aiRequestsUsedToday: number;
    voiceSecondsUsedToday: number;
  },
  limits: FreeTierQuotaLimits = DEFAULT_FREE_LIMITS,
  now: Date = new Date(),
): DailyQuotaSnapshot {
  const nextMidnight = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0),
  );

  const quotaExceeded =
    counts.messagesUsedToday >= limits.dailyMessages ||
    counts.aiRequestsUsedToday >= limits.dailyAiRequests ||
    counts.voiceSecondsUsedToday >= limits.dailyVoiceSeconds;

  return {
    messagesUsedToday: counts.messagesUsedToday,
    messagesLimitDaily: limits.dailyMessages,
    aiRequestsUsedToday: counts.aiRequestsUsedToday,
    aiRequestsLimitDaily: limits.dailyAiRequests,
    voiceSecondsUsedToday: counts.voiceSecondsUsedToday,
    voiceSecondsLimitDaily: limits.dailyVoiceSeconds,
    quotaExceeded,
    resetAtIso: nextMidnight.toISOString(),
  };
}

export function isQuotaExceededErrorMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes('429') ||
    normalized.includes('resource_exhausted') ||
    normalized.includes('quota') ||
    normalized.includes('rate limit')
  );
}
