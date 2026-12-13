import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRafiqSystemInstruction,
  clampSpeechParameters,
  detectPrimaryLanguage,
  isLikelyMaleVoiceName,
  sanitizeSensitiveMemory,
  selectPreferredMaleVoice,
  semanticMemorySearch,
  validatePasswordStrength,
} from './rafiqLogic.ts';
import { evaluateQuotaSnapshot, isQuotaExceededErrorMessage } from './quotas.ts';
import type { BrowserVoiceOption, MemoryItemDTO } from './types.ts';

test('detects Arabic vs English accurately', () => {
  assert.equal(detectPrimaryLanguage('أهلاً يا رفيق، كيف حالك اليوم؟'), 'ar');
  assert.equal(detectPrimaryLanguage('Hello Rafiq, let us discuss TypeScript.'), 'en');
});

test('semanticMemorySearch filters unconsented items and ranks Arabic normalized matches', () => {
  const memories: MemoryItemDTO[] = [
    {
      id: 'm1',
      userId: 'u1',
      category: 'preference',
      content: 'أفضل التخطيط لأهدافي الأسبوعية باللغة العربية',
      keywords: ['تخطيط', 'اهداف'],
      importance: 'high',
      consentConfirmed: true,
      createdAtMs: 100,
      updatedAtMs: 100,
    },
    {
      id: 'm2',
      userId: 'u1',
      category: 'fact',
      content: 'Unapproved draft note',
      keywords: ['تخطيط'],
      importance: 'high',
      consentConfirmed: false,
      createdAtMs: 200,
      updatedAtMs: 200,
    },
  ];
  const results = semanticMemorySearch(memories, 'خطة الاهداف', 5);
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'm1');
});

test('sanitizeSensitiveMemory blocks passwords, card numbers, and API keys', () => {
  assert.equal(sanitizeSensitiveMemory('password: mySecret123').safe, false);
  assert.equal(sanitizeSensitiveMemory('AIzaSyA123456789012345678901234567890').safe, false);
  assert.equal(sanitizeSensitiveMemory('أفضل القهوة السادة في الصباح').safe, true);
});

test('clampSpeechParameters keeps speed, pitch, and volume bounded', () => {
  const clamped = clampSpeechParameters(5, 0.1, 3);
  assert.deepEqual(clamped, { voiceSpeed: 1.8, voicePitch: 0.7, voiceVolume: 1.0 });
});

test('selectPreferredMaleVoice prioritizes male voice matching language', () => {
  const voices: BrowserVoiceOption[] = [
    { voiceURI: 'f1', name: 'Salma Arabic', lang: 'ar-SA', localService: true, default: false, isMaleHeuristic: isLikelyMaleVoiceName('Salma Arabic') },
    { voiceURI: 'm1', name: 'Majed Arabic Male', lang: 'ar-SA', localService: true, default: false, isMaleHeuristic: isLikelyMaleVoiceName('Majed Arabic Male') },
    { voiceURI: 'm2', name: 'Daniel English', lang: 'en-US', localService: true, default: false, isMaleHeuristic: isLikelyMaleVoiceName('Daniel English') },
  ];
  assert.equal(selectPreferredMaleVoice(voices, 'ar')?.voiceURI, 'm1');
  assert.equal(selectPreferredMaleVoice(voices, 'en')?.voiceURI, 'm2');
});

test('evaluateQuotaSnapshot detects free-tier limits cleanly', () => {
  const ok = evaluateQuotaSnapshot({ messagesUsedToday: 5, aiRequestsUsedToday: 5, voiceSecondsUsedToday: 60 });
  assert.equal(ok.quotaExceeded, false);

  const exceeded = evaluateQuotaSnapshot({ messagesUsedToday: 60, aiRequestsUsedToday: 10, voiceSecondsUsedToday: 0 });
  assert.equal(exceeded.quotaExceeded, true);
  assert.equal(isQuotaExceededErrorMessage('429 RESOURCE_EXHAUSTED'), true);
});

test('validatePasswordStrength enforces minimum security rules', () => {
  assert.equal(validatePasswordStrength('short1').valid, false);
  assert.equal(validatePasswordStrength('onlyletters').valid, false);
  assert.equal(validatePasswordStrength('RafiqPass123').valid, true);
});

test('buildRafiqSystemInstruction builds concise spoken voice rules', () => {
  const prompt = buildRafiqSystemInstruction({
    preferredLanguage: 'ar',
    preferredName: 'أحمد',
    isVoiceMode: true,
  });
  assert.match(prompt, /أحمد/);
  assert.match(prompt, /VOICE mode/);
});
