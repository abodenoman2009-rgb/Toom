# Rafiq AI – رفيقي الذكي (100% Free-Tier Edition)

**Rafiq AI** is a bilingual (Arabic RTL default + English LTR) personal AI companion built strictly on **free-tier and open-source tools**, with zero paid subscriptions, zero credit card defaults, explicit quota protection, and consent-first personal memory.

## Architecture & Directory Structure

- `server.ts`, `server/` — Node.js + Express + TypeScript backend API, custom `bcryptjs` + 6-digit OTP email auth (`nodemailer`), JWT + persisted `sessions`/`devices`, daily quota guards, Gemini Free Tier + optional local Ollama streaming, and repository layer.
- `prisma/` — Prisma schema (`schema.prisma`) & PostgreSQL SQL migration (`migrations/001_init/migration.sql`) defining all 11 core tables (`users`, `user_profiles`, `conversations`, `messages`, `memory_items`, `user_settings`, `sessions`, `devices`, `email_verifications`, `password_resets`, `usage_records`) plus `security_events`.
- `packages/shared/` — Shared TypeScript DTOs, free-tier quota rules, pure companion logic, and unit tests.
- `src/` — React + TypeScript + Vite + Tailwind CSS v4 web application featuring all 12 views (`Welcome`, `Register`, `Login`, `Email OTP Verify`, `Home`, `Text Chat`, `Voice Chat`, `History`, `Personal Memory`, `App Settings`, `Account Settings`, `Devices & Sessions`) + `Password Recovery` + `Usage & Service Health Dashboard`.
- `apps/mobile/` — Expo React Native mobile client using `expo-speech` and `expo-av`.
- `docs/` — Guides for Supabase Free PostgreSQL, Gemini Free Tier & Ollama, Gmail SMTP App Password, Free Hosting Matrix, and Expo EAS builds.

## Quick Local Start

```bash
npm install
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env (or use local Ollama)
npm run dev
```
Open `http://localhost:3000`.

- **Database in Preview**: When `DATABASE_URL` is unset, the backend uses a persistent local SQLite database (`.data/rafiq.db`) via Node 22 `node:sqlite`. When `DATABASE_URL` & `DIRECT_URL` are set to **Supabase Free PostgreSQL**, it connects via **Prisma**.
- **Voice Engine**: Uses 100% free browser **Web Speech API** (`SpeechRecognition`) and **`SpeechSynthesis`** with automatic male Arabic/English voice selection, pause handling, interruption/barge-in, and automatic text fallback in unsupported browsers.

## Verification

```bash
bash scripts/verify-free-tier.sh
```
