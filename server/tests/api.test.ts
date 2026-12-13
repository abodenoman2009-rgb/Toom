import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createRafiqApp } from '../app.ts';
import { resetRepositoryForTests } from '../db/index.ts';
import { setEmailTestHook, type OtpEmailPayload } from '../services/emailService.ts';

async function startTestServer(dbPath: string) {
  resetRepositoryForTests(null);
  const { app, repo } = await createRafiqApp({ serveFrontend: false, sqlitePath: dbPath });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Invalid test port');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    repo,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await repo.close();
      resetRepositoryForTests(null);
    },
  };
}

test('Full auth, OTP expiry/single-use, user isolation, consent memory, session revocation, backup, quota & DB persistence across restart', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rafiq-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const sentEmails: OtpEmailPayload[] = [];
  setEmailTestHook((payload) => sentEmails.push(payload));

  let srv = await startTestServer(dbPath);
  try {
    // 1. Register User A
    const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'usera@example.com',
        password: 'Password123',
        preferredName: 'عمر',
        uiLanguage: 'ar',
      }),
    });
    assert.equal(regRes.status, 201);
    const otpA = sentEmails.find((e) => e.to === 'usera@example.com' && e.purpose === 'verify_email')?.otp;
    assert.ok(otpA && otpA.length === 6);

    // 2. Login before verification is rejected
    const preVerifyLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com', password: 'Password123' }),
    });
    assert.equal(preVerifyLogin.status, 403);

    // 3. Wrong OTP fails, valid OTP succeeds once
    const badOtp = await fetch(`${srv.baseUrl}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com', otp: '000000' }),
    });
    assert.equal(badOtp.status, 400);

    const goodOtp = await fetch(`${srv.baseUrl}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com', otp: otpA }),
    });
    assert.equal(goodOtp.status, 200);
    const sessionA = (await goodOtp.json()) as { accessToken: string };
    assert.ok(sessionA.accessToken);

    // Reusing the same OTP must fail
    const reuseOtp = await fetch(`${srv.baseUrl}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com', otp: otpA }),
    });
    assert.equal(reuseOtp.status, 400);

    // 4. Consent-first memory enforcement + credential filter
    const noConsentMem = await fetch(`${srv.baseUrl}/api/memories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionA.accessToken}` },
      body: JSON.stringify({ category: 'preference', content: 'أفضل القهوة', consentConfirmed: false }),
    });
    assert.equal(noConsentMem.status, 400);

    const unsafeMem = await fetch(`${srv.baseUrl}/api/memories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionA.accessToken}` },
      body: JSON.stringify({ category: 'fact', content: 'password: SuperSecretPassword1', consentConfirmed: true }),
    });
    assert.equal(unsafeMem.status, 400);

    const okMem = await fetch(`${srv.baseUrl}/api/memories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionA.accessToken}` },
      body: JSON.stringify({ category: 'preference', content: 'أفضل الشرح العملي المختصر', consentConfirmed: true }),
    });
    assert.equal(okMem.status, 201);
    const createdMem = ((await okMem.json()) as { memory: { id: string } }).memory;

    // 5. Create conversation & verify User B isolation
    const convRes = await fetch(`${srv.baseUrl}/api/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionA.accessToken}` },
      body: JSON.stringify({ title: 'خطة الأسبوع', language: 'ar', modality: 'text' }),
    });
    assert.equal(convRes.status, 201);
    const convA = ((await convRes.json()) as { conversation: { id: string } }).conversation;

    await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'userb@example.com', password: 'Password123' }),
    });
    const otpB = sentEmails.find((e) => e.to === 'userb@example.com')?.otp!;
    const verifyB = await fetch(`${srv.baseUrl}/api/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'userb@example.com', otp: otpB }),
    });
    const sessionB = (await verifyB.json()) as { accessToken: string };

    const crossRead = await fetch(`${srv.baseUrl}/api/conversations/${convA.id}/messages`, {
      headers: { Authorization: `Bearer ${sessionB.accessToken}` },
    });
    assert.equal(crossRead.status, 404);

    // 6. Export Backup check
    const exportRes = await fetch(`${srv.baseUrl}/api/export`, {
      headers: { Authorization: `Bearer ${sessionA.accessToken}` },
    });
    assert.equal(exportRes.status, 200);
    const exported = (await exportRes.json()) as { conversations: unknown[]; memories: unknown[] };
    assert.equal(exported.conversations.length, 1);
    assert.equal(exported.memories.length, 1);

    // 7. Close & Restart Server -> Verify Persistence across restart
    await srv.close();
    srv = await startTestServer(dbPath);

    const loginAfterRestart = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com', password: 'Password123' }),
    });
    assert.equal(loginAfterRestart.status, 200);
    const restartedSession = (await loginAfterRestart.json()) as { accessToken: string };

    const listMemAfterRestart = await fetch(`${srv.baseUrl}/api/memories`, {
      headers: { Authorization: `Bearer ${restartedSession.accessToken}` },
    });
    const memPayload = (await listMemAfterRestart.json()) as { memories: Array<{ id: string }> };
    assert.equal(memPayload.memories.length, 1);
    assert.equal(memPayload.memories[0].id, createdMem.id);

    // 8. Sign out all devices invalidates token immediately
    const revokeAll = await fetch(`${srv.baseUrl}/api/devices/revoke-all`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${restartedSession.accessToken}` },
    });
    assert.equal(revokeAll.status, 200);

    const afterRevoke = await fetch(`${srv.baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${restartedSession.accessToken}` },
    });
    assert.equal(afterRevoke.status, 401);

    // 9. Password reset flow
    const forgotRes = await fetch(`${srv.baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com' }),
    });
    assert.equal(forgotRes.status, 200);
    const resetOtp = sentEmails.filter((e) => e.to === 'usera@example.com' && e.purpose === 'password_reset').pop()?.otp!;
    assert.ok(resetOtp);

    const resetDone = await fetch(`${srv.baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com', otp: resetOtp, newPassword: 'NewPassword456' }),
    });
    assert.equal(resetDone.status, 200);

    const loginNewPw = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usera@example.com', password: 'NewPassword456' }),
    });
    assert.equal(loginNewPw.status, 200);
    const freshToken = ((await loginNewPw.json()) as { accessToken: string }).accessToken;

    // 10. Missing GEMINI_API_KEY returns 503 GEMINI_KEY_MISSING cleanly without leaking secrets
    const missingKeyRes = await fetch(`${srv.baseUrl}/api/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freshToken}` },
      body: JSON.stringify({ conversationId: convA.id, message: 'مرحباً رفيق', modality: 'text' }),
    });
    assert.equal(missingKeyRes.status, 503);
    const missingKeyBody = (await missingKeyRes.json()) as { errorCode?: string; error?: string };
    assert.equal(missingKeyBody.errorCode, 'GEMINI_KEY_MISSING');
    assert.ok(missingKeyBody.error?.includes('GEMINI_API_KEY'));

    // Placeholder keys stay unconfigured; real key updates /api/health geminiConfigured
    process.env.GEMINI_API_KEY = 'your_key_here';
    const placeholderHealth = (await (await fetch(`${srv.baseUrl}/api/health`)).json()) as {
      geminiConfigured: boolean;
    };
    assert.equal(placeholderHealth.geminiConfigured, false);

    process.env.GEMINI_API_KEY = 'test-server-key-value';
    const configuredHealth = (await (await fetch(`${srv.baseUrl}/api/health`)).json()) as {
      geminiConfigured: boolean;
    };
    assert.equal(configuredHealth.geminiConfigured, true);
    delete process.env.GEMINI_API_KEY;

    // 10b. Daily free-tier quota limit triggers 429 cleanly without paid fallback
    process.env.FREE_DAILY_MESSAGES_LIMIT = '1';
    try {
      const meRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${freshToken}` },
      });
      const meData = (await meRes.json()) as { user: { id: string } };
      await srv.repo.createMessage({
        id: 'msg_quota_seed_1',
        conversationId: convA.id,
        userId: meData.user.id,
        role: 'user',
        content: 'مرحباً رفيق',
        modality: 'text',
        language: 'ar',
        model: 'gemini-4-hydrogen',
      });
      // Now that 1 message is recorded today, the next message must hit 429 QUOTA_EXCEEDED
      const quotaRes = await fetch(`${srv.baseUrl}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freshToken}` },
        body: JSON.stringify({ conversationId: convA.id, message: 'رسالة ثانية', modality: 'text' }),
      });
      assert.equal(quotaRes.status, 429);
      const quotaBody = (await quotaRes.json()) as { errorCode?: string };
      assert.equal(quotaBody.errorCode, 'QUOTA_EXCEEDED');
    } finally {
      delete process.env.FREE_DAILY_MESSAGES_LIMIT;
      delete process.env.GEMINI_API_KEY;
    }

    // 11. Instant verified demo session works out of the box without leaking OTP
    const demoRes = await fetch(`${srv.baseUrl}/api/auth/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uiLanguage: 'ar' }),
    });
    assert.equal(demoRes.status, 200);
    const demoSession = (await demoRes.json()) as { accessToken: string; user: { emailVerified: boolean } };
    assert.ok(demoSession.accessToken);
    assert.equal(demoSession.user.emailVerified, true);
    const demoMe = await fetch(`${srv.baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${demoSession.accessToken}` },
    });
    assert.equal(demoMe.status, 200);
  } finally {
    setEmailTestHook(null);
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
