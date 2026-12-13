import http from 'node:http';
import { getServerConfig } from './server/config/env.ts';
import { createRafiqApp } from './server/app.ts';

async function main() {
  const cfg = getServerConfig();
  if (!cfg.geminiApiKey) {
    console.warn('[Rafiq AI] GEMINI_API_KEY is not configured. Cloud Gemini chat will stay disabled until added to environment/Secrets.');
  }
  if (!cfg.databaseUrl) {
    console.info('[Rafiq AI] DATABASE_URL is empty. Running with built-in persistent SQLite preview database (.data/rafiq.db).');
  }
  if (!cfg.smtpConfigured) {
    console.info('[Rafiq AI] SMTP credentials not configured. Non-production OTP emails will log to server console.');
  }

  const server = http.createServer();
  const { app } = await createRafiqApp({ serveFrontend: true, httpServer: server });
  server.on('request', app);

  server.listen(cfg.port, '0.0.0.0', () => {
    console.info(`[Rafiq AI] Free-Tier Server running on http://0.0.0.0:${cfg.port}`);
  });
}

main().catch((err) => {
  console.error('[Rafiq AI] Fatal startup error:', err);
  process.exit(1);
});
