import nodemailer from 'nodemailer';
import { getServerConfig } from '../config/env.ts';
import type { AppLanguage } from '../../packages/shared/types.ts';

export interface OtpEmailPayload {
  to: string;
  otp: string;
  purpose: 'verify_email' | 'password_reset';
  language: AppLanguage;
}

export interface EmailSendResult {
  deliveryMode: 'smtp' | 'dev-console';
}

export type EmailTestHook = (payload: OtpEmailPayload) => void;
let testHook: EmailTestHook | null = null;

export function setEmailTestHook(hook: EmailTestHook | null): void {
  testHook = hook;
}

export async function sendOtpEmail(payload: OtpEmailPayload): Promise<EmailSendResult> {
  const cfg = getServerConfig();

  if (testHook) {
    testHook(payload);
  }

  const subject =
    payload.purpose === 'verify_email'
      ? payload.language === 'en'
        ? 'Rafiq AI — Email Verification Code'
        : 'رفيق AI — رمز تأكيد البريد الإلكتروني'
      : payload.language === 'en'
      ? 'Rafiq AI — Password Reset Code'
      : 'رفيق AI — رمز استعادة كلمة المرور';

  const heading =
    payload.purpose === 'verify_email'
      ? payload.language === 'en'
        ? 'Verify your email address'
        : 'تأكيد بريدك الإلكتروني'
      : payload.language === 'en'
      ? 'Reset your password'
      : 'استعادة كلمة المرور';

  const bodyText =
    payload.language === 'en'
      ? `${heading}\n\nYour 6-digit code is: ${payload.otp}\nIt expires in 10 minutes and can only be used once.`
      : `${heading}\n\nرمز التحقق المكوّن من 6 أرقام هو: ${payload.otp}\nينتهي هذا الرمز خلال 10 دقائق ويُستخدم مرة واحدة فقط.`;

  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; color: #818cf8;">Rafiq AI – رفيقي الذكي</h2>
      <p style="margin: 0 0 16px; color: #cbd5e1;">${heading}</p>
      <div style="font-size: 30px; font-weight: 700; letter-spacing: 6px; padding: 14px 20px; background: #1e293b; border-radius: 8px; text-align: center; color: #ffffff;">
        ${payload.otp}
      </div>
      <p style="margin: 16px 0 0; font-size: 13px; color: #94a3b8;">
        ${payload.language === 'en' ? 'Valid for 10 minutes. Single-use only.' : 'صالح لمدة 10 دقائق ويُستخدم لمرة واحدة فقط.'}
      </p>
    </div>
  `;

  if (!cfg.smtpConfigured) {
    if (cfg.isProd && !testHook) {
      throw new Error('SMTP_USER and SMTP_PASSWORD are required in production to deliver OTP emails.');
    }
    if (!cfg.isProd) {
      console.info(`[Rafiq AI][DEV-EMAIL] Purpose=${payload.purpose} To=${payload.to} OTP=${payload.otp}`);
    }
    return { deliveryMode: 'dev-console' };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    auth: {
      user: cfg.smtpUser,
      pass: cfg.smtpPassword,
    },
  });

  await transporter.sendMail({
    from: `"${cfg.smtpFromName}" <${cfg.smtpUser}>`,
    to: payload.to,
    subject,
    text: bodyText,
    html,
  });

  return { deliveryMode: 'smtp' };
}
