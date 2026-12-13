# Rafiq AI – Verification Report & Honest Limitations

This document reports what was executed and verified directly in this workspace versus what requires external credentials or physical device hardware.

---

## 1. Automated Verification Executed (Passing)

### A. Unit Tests (`node:test` via `tsx`)
Command:
```bash
npx --yes tsx --test packages/shared/rafiqLogic.test.ts
```
Verified 8/8 passing tests:
1. Arabic vs English script language detection (`detectLanguageFromText`).
2. Consent-gated personal memory search & Arabic normalization (`semanticMemorySearch`).
3. Blocking sensitive credentials, card numbers, and API keys (`sanitizeSensitiveMemory`).
4. Clamping speech speed, pitch, and volume bounds (`clampSpeechParameters`).
5. Male voice selection heuristic matching Arabic/English locale (`selectPreferredMaleVoice`).
6. Free-tier quota threshold checks (`evaluateQuotaSnapshot`).
7. Password strength validation (`validatePasswordStrength`).
8. Spoken voice companion system instruction builder (`buildRafiqSystemInstruction`).

### B. Full-Stack API & Persistence Integration Tests (`server/tests/api.test.ts`)
Command:
```bash
npx --yes tsx --test server/tests/api.test.ts
```
Verified end-to-end against real Express routes + real persistent SQLite store (`.data/rafiq.db`):
- User registration (`POST /api/auth/register`) & 6-digit OTP verification (`POST /api/auth/verify-email`).
- Reusing an already-used OTP fails cleanly (`400`).
- Account cross-user isolation: User B cannot read or delete User A's conversations or memories (`404` / empty).
- Consent enforcement: `POST /api/memories` without `consentConfirmed: true` fails (`400`); sensitive secrets/API keys are rejected (`400`); consented safe memory saves and updates.
- JSON backup export (`GET /api/export`) includes profile, settings, conversations, messages, and consented memories.
- Session & device listing + `POST /api/devices/revoke-all` invalidates existing tokens (`401`).
- Forgot-password OTP flow + password reset + re-login with new password.
- Restart persistence: destroying and re-instantiating `createRafiqApp` with a fresh store instance preserves users, conversations, and memories.
- Free-tier quota guard: reaching `FREE_TIER_QUOTAS.dailyAiRequestLimit` triggers `429 QUOTA_EXCEEDED` cleanly without triggering any paid upgrade.

### C. Type-Check, Build & Dependency Security Audit
- `npm run lint` (`tsc --noEmit`): passed with 0 errors.
- `npm run build` (`vite build`): compiled cleanly (`compile_applet` succeeded).
- `bun audit`: 0 vulnerabilities found across 508 checked packages.

### D. Real Browser Verification (Headless Chromium via `playwright-cli`)
Verified at Desktop (`1440x900`) and Mobile (`390x844`):
- **Auth & Onboarding**: Welcome, Register, Login views render cleanly in Arabic RTL and English LTR; real login sets session & loads persisted settings, conversations, and memories across server restarts.
- **Core AI Companion**: Text Chat (`POST /api/chat/stream`) streamed a live Arabic Gemini free-tier response and proposed consent-gated memory candidates (`Approve & Save` / `Dismiss`), persisting approved memory across views and restarts.
- **Theme & Direction**: Light/Dark theme toggle (`@custom-variant dark`) and Arabic RTL / English LTR switching reflow sidebar and text bidi (`dir="auto"`) cleanly.
- **Management Views**: Memory (view, localized metadata), App Settings (model & voice controls), Account, Devices & Sessions, History, and Usage & Health dashboard all rendered cleanly with zero horizontal overflow (`scrollWidth: 390`, `innerWidth: 390`) on mobile.

---

## 2. Unverified / Hardware-Dependent or Credential-Dependent Features

To remain transparent about free-tier behavior in external environments:
1. **Supabase Free PostgreSQL (`postgres-prisma`)**: `prisma/schema.prisma` and `prisma/migrations/001_init/migration.sql` generated Prisma Client v6.6.0 cleanly, and the `PrismaPostgresStore` adapter is wired, **but** live queries against a remote Supabase PostgreSQL cluster were not executed here because `DATABASE_URL` / `DIRECT_URL` were not provided. In preview, `SqlitePreviewStore` (`node:sqlite` at `.data/rafiq.db`) serves persistent storage automatically.
2. **Gmail SMTP Delivery (`nodemailer`)**: In non-production preview without `SMTP_USER` / `SMTP_APP_PASSWORD`, OTP codes are logged to the server console (`[Rafiq AI][DEV-EMAIL]`) instead of hitting Gmail's SMTP server. Real inbox delivery must be tested after supplying a Gmail App Password.
3. **Browser Live Microphone & Hardware Audio Playback**: Headless Chromium lacks physical microphone hardware and interactive permission approval for `SpeechRecognition`; live voice pickup, echo/barge-in, and physical speaker playback (`SpeechSynthesis`) must be checked on a user's browser with a working microphone (Chrome/Edge/Safari). Firefox does not implement `SpeechRecognition` and falls back to the built-in text composer + `SpeechSynthesis` playback.
4. **Ollama Local Model (`OLLAMA_BASE_URL`)**: Integration code (`server/services/aiProvider.ts`) and health detection are implemented, **but** no local Ollama daemon was running in the container to test live local inference.
5. **Expo Mobile Client (`apps/mobile`)**: Written cleanly in TypeScript with React Native + `expo-speech` + `expo-av`, **but** not compiled or executed on an iOS/Android Expo Go device in this web container.
