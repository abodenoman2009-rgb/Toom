# Gemini Free Tier & Gmail SMTP Setup

## 1. Gemini API Key (Free Tier)
1. Sign in to Google AI Studio and click **Get API key → Create API key**.
2. Keep the key on the Free Tier (do not attach billing unless you intentionally want paid quotas).
3. Put the key in your server environment:
   ```env
   GEMINI_API_KEY=your_key_here
   ```
4. Rafiq AI restricts cloud models to `gemini-4-hydrogen` and `gemini-3.5-flash-lite` and blocks automatic billing upgrades. Daily limits per user are configured via:
   - `FREE_DAILY_MESSAGES_LIMIT` (default `60`)
   - `FREE_DAILY_AI_REQUESTS_LIMIT` (default `80`)
   - `FREE_DAILY_VOICE_SECONDS_LIMIT` (default `1800`)

## 2. Optional 100% Open-Source Local AI (Ollama)
1. Install Ollama locally or run `docker compose --profile local-ai up -d`.
2. Pull a model (e.g. `ollama pull llama3.2`).
3. Set `OLLAMA_BASE_URL=http://localhost:11434` and switch to **Ollama Local** inside **App Settings**.

## 3. Gmail SMTP App Password (Free OTP Delivery)
1. Turn on **2-Step Verification** in your Google Account (`myaccount.google.com/security`).
2. Search **App passwords** and generate one for `Rafiq AI`.
3. Configure `.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your.address@gmail.com
   SMTP_PASSWORD=your_16_char_app_password
   ```
4. During local development (`NODE_ENV !== 'production'`), if `SMTP_USER` / `SMTP_PASSWORD` are unset, Rafiq AI logs the 6-digit OTP to the server terminal only and never exposes it in HTTP JSON responses.
