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
import {
  renderPortalLaunchEmail,
  type PortalLaunchEmailData,
} from "./templates/portal-launch-announcement";
import {
  renderTrackThemeDeadlineEmail,
  type TrackThemeDeadlineEmailData,
} from "./templates/track-theme-deadline-reminder";
import {
  renderFinalTeamFormationEmail,
  type FinalTeamFormationEmailData,
} from "./templates/final-team-formation-reminder";

interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailDispatchResult {
  success: boolean;
  provider?: "resend" | "mock";
  id?: string;
  error?: string;
}

function isConfiguredValue(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return trimmed.length > 0 && !trimmed.includes("your_api_key");
}

/**
 * Shared HTTPS email transport powered exclusively by the Resend REST API.
 * Never uses SMTP or Nodemailer. Falls back to console mocking in local dev if RESEND_API_KEY is unset.
 */
async function dispatchEmail({
  to,
  subject,
  html,
  text,
}: SendEmailPayload): Promise<EmailDispatchResult> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!isConfiguredValue(resendKey)) {
    console.warn(`[Email Service] RESEND_API_KEY not configured. Mocked email "${subject}" to ${to}`);
    return { success: true, provider: "mock" };
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || "HackIEEE <noreply@ieeenirma.org>";
  const replyTo = process.env.RESEND_REPLY_TO?.trim() || "deep@computer.org";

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

    if (result.error) {
      console.error(`[Email Service: Resend] Failed "${subject}" to ${to}:`, result.error.message);
      return { success: false, provider: "resend", error: result.error.message };
    }

    console.log(`[Email Service: Resend] Sent "${subject}" to ${to} (${result.data?.id})`);
    return { success: true, provider: "resend", id: result.data?.id };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Resend dispatch failed";
    console.error(`[Email Service: Resend] Unexpected error sending to ${to}:`, msg);
    return { success: false, provider: "resend", error: msg };
  }
}

/**
 * Dispatches a batch of emails with bounded concurrency via the Resend HTTPS API.
 */
export async function sendBulkEmails(
  messages: SendEmailPayload[],
  concurrency = 3
): Promise<Array<{ to: string } & EmailDispatchResult>> {
  const results: Array<{ to: string } & EmailDispatchResult> = [];
  const step = Math.max(1, concurrency);

  for (let i = 0; i < messages.length; i += step) {
    const chunk = messages.slice(i, i + step);
    const chunkResults = await Promise.all(
      chunk.map(async (msg) => ({
        to: msg.to,
        ...(await dispatchEmail(msg)),
      }))
    );
    results.push(...chunkResults);
  }

  return results;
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

export async function sendPortalLaunchAnnouncementEmail(data: PortalLaunchEmailData) {
  const { subject, html, text } = renderPortalLaunchEmail(data);
  return dispatchEmail({ to: data.email, subject, html, text });
}

export async function sendTrackThemeDeadlineEmail(data: TrackThemeDeadlineEmailData) {
  const { subject, html, text } = renderTrackThemeDeadlineEmail(data);
  return dispatchEmail({ to: data.email, subject, html, text });
}

export async function sendFinalTeamFormationReminderEmail(data: FinalTeamFormationEmailData) {
  const { subject, html, text } = renderFinalTeamFormationEmail(data);
  return dispatchEmail({ to: data.email, subject, html, text });
}
