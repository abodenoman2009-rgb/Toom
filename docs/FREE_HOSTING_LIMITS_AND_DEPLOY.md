# Free-Tier Limits & Honest Hosting Matrix (2025–2026)

Rafiq AI strictly adheres to a **zero-paid-default** policy. Every external dependency below has explicit free-tier ceilings that you should know before publishing.

| Service | Free Plan Allowance | Real Limits & Caveats | What Happens When Exhausted |
| :--- | :--- | :--- | :--- |
| **Gemini API (Google AI Studio)** | Free input/output tokens on `gemini-4-hydrogen` & `gemini-3.5-flash-lite` | Strict **RPM** (~5–15 RPM) & daily **RPD** limits resetting midnight Pacific Time. Google may use free-tier prompts to improve products. | Returns `429 RESOURCE_EXHAUSTED`. Rafiq AI catches it, logs a quota event, shows a clear message, and offers local **Ollama** without auto-upgrading to billing. |
| **Supabase Free PostgreSQL** | 500 MB database storage, unlimited API queries, 2 active projects | Projects **pause after 7 days of inactivity** (resumable in dashboard). No automated backups on free tier. | Export JSON backups anytime from **App Settings → Export JSON Backup**. |
| **Gmail SMTP (App Password)** | $0 email delivery via Google Workspace / Gmail | Standard consumer Gmail limit is ~**500 emails/day**; requires 2-Step Verification enabled on Gmail to generate an App Password. | OTP resend pauses if daily cap is exceeded. In non-production dev mode, OTPs also log to the server console. |
| **Browser Voice (Web Speech + SpeechSynthesis)** | 100% Free, runs inside the browser | `SpeechRecognition` works best in Chrome/Edge; Firefox and some WebViews lack continuous STT and automatically fall back to text input + `SpeechSynthesis`. | Graceful banner switches to text input while preserving `SpeechSynthesis` playback. |
| **Render Free Web Service** | Permanent $0 Hobby web container (512 MB RAM, <1 vCPU) | **Spins down after 15 minutes** of idle traffic (~30–50s cold start). Render's own free PostgreSQL **deletes after 30 days** — pair Render Web Service with **Supabase Free PostgreSQL** instead! | Cold wake-up delay; DB stays safe on Supabase. |
| **Railway Free Plan** | $5/month recurring resource credit (1 vCPU, 0.5 GB RAM, sleeps after 5–10 min idle) | Once the monthly $5 credit pool runs out, services pause until the next billing cycle unless you add a payment method. | Container pauses cleanly; zero surprise charges if no card is attached. |
| **Expo / EAS Free Build** | Free local dev (`expo start`) + limited monthly EAS cloud builds | Free EAS builds queue behind paid builds and have a monthly build quota (~30 builds/month). Expo Go lacks native continuous STT without a custom dev build. | Use `expo-speech` + text input / OS keyboard dictation in Expo Go. |

## Recommended Zero-Card Production Stack
1. **Database**: **Supabase Free PostgreSQL** (500 MB persistent Postgres)
2. **App Server + Web UI**: **Render Free Web Service** (Docker) or **Railway Free Plan**
3. **AI Brain**: **Gemini Free Tier** (`GEMINI_API_KEY`) + optional local **Ollama** (`docker compose --profile local-ai up`)
4. **Email OTP**: **Gmail SMTP App Password**
