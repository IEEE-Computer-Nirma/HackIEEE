import nodemailer from "nodemailer";
import { Resend } from "resend";
import {
  renderRegistrationEmail,
  type RegistrationEmailData,
} from "./templates/registration-confirmation";
import { renderTeamInviteEmail, type TeamInviteEmailData } from "./templates/team-invite";
import {
  renderPasswordRecoveryEmail,
  type PasswordRecoveryEmailData,
} from "./templates/password-recovery";

interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Shared Nodemailer SMTP transport (primary) with automatic Resend fallback.
 * Note: Routes importing this module must run on the Node.js runtime (default in App Router),
 * because Nodemailer requires Node net/tls sockets.
 */
async function dispatchEmail({ to, subject, html, text }: SendEmailPayload): Promise<{
  success: boolean;
  provider?: "nodemailer" | "resend" | "mock";
  id?: string;
  error?: string;
}> {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpSecure = process.env.SMTP_SECURE === "true" || smtpPort === 465;

  const fromAddress =
    process.env.SMTP_FROM?.trim() ||
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "HackIEEE <noreply@ieeenirma.org>";
  const replyTo = process.env.RESEND_REPLY_TO?.trim() || "deep@computer.org";

  // 1. Primary Transport: Nodemailer SMTP Relay (Brevo / Google Workspace / Gmail / AWS SES)
  if (smtpHost && smtpUser && smtpPass && !smtpUser.includes("your_smtp_username")) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 8000,
      });

      const info = await transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        html,
        text,
        ...(replyTo ? { replyTo } : {}),
      });

      console.log(`[Email Service: Nodemailer] Sent "${subject}" to ${to} (${info.messageId})`);
      return { success: true, provider: "nodemailer", id: info.messageId };
    } catch (smtpErr: unknown) {
      const msg = smtpErr instanceof Error ? smtpErr.message : "SMTP dispatch failed";
      console.warn(`[Email Service: Nodemailer] Dispatch failed, checking fallback:`, msg);
    }
  }

  // 2. Fallback Transport: Resend API (when SMTP is not configured or failed)
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey && !resendKey.includes("your_api_key")) {
    try {
      const resend = new Resend(resendKey);
      const result = await resend.emails.send({
        from: fromAddress,
        to: [to],
        subject,
        html,
        text,
        ...(replyTo ? { replyTo } : {}),
      });

      if (!result.error) {
        console.log(`[Email Service: Resend] Sent "${subject}" to ${to} (${result.data?.id})`);
        return { success: true, provider: "resend", id: result.data?.id };
      }
      return { success: false, provider: "resend", error: result.error.message };
    } catch (resendErr: unknown) {
      const msg = resendErr instanceof Error ? resendErr.message : "Resend dispatch failed";
      return { success: false, provider: "resend", error: msg };
    }
  }

  console.warn(`[Email Service] Neither SMTP nor RESEND_API_KEY configured. Mocked email to ${to}`);
  return { success: true, provider: "mock" };
}

export async function sendRegistrationConfirmationEmail(data: RegistrationEmailData) {
  const { subject, html, text } = renderRegistrationEmail(data);
  return dispatchEmail({ to: data.email, subject, html, text });
}

export async function sendTeamInviteEmail(data: TeamInviteEmailData) {
  const { subject, html, text } = renderTeamInviteEmail(data);
  return dispatchEmail({ to: data.inviteeEmail, subject, html, text });
}

export async function sendPasswordRecoveryEmail(data: PasswordRecoveryEmailData) {
  const { subject, html, text } = renderPasswordRecoveryEmail(data);
  return dispatchEmail({ to: data.email, subject, html, text });
}
