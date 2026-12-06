import nodemailer, { type Transporter } from "nodemailer";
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

export interface EmailDispatchResult {
  success: boolean;
  provider?: "nodemailer" | "resend" | "mock";
  relay?: string;
  id?: string;
  error?: string;
}

interface SmtpRelayConfig {
  id: string;
  host?: string;
  service?: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

const MAX_NUMBERED_RELAYS = 10;
const transporterCache = new Map<string, Transporter>();
let roundRobinIndex = 0;

function isConfiguredValue(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.includes("your_smtp_username") &&
    !trimmed.includes("your_smtp_password") &&
    !trimmed.includes("your_api_key")
  );
}

/**
 * Collects all configured Nodemailer SMTP relays in order:
 * 1. Primary SMTP_HOST / SMTP_SERVICE + SMTP_USER + SMTP_PASS
 * 2. Numbered relays SMTP_USER_2..SMTP_USER_10 (sharing SMTP_HOST/PORT unless overridden)
 * 3. Optional JSON array in SMTP_RELAYS
 */
function getConfiguredSmtpRelays(): SmtpRelayConfig[] {
  const relays: SmtpRelayConfig[] = [];
  const defaultHost = process.env.SMTP_HOST?.trim();
  const defaultService = process.env.SMTP_SERVICE?.trim();
  const defaultPort = Number(process.env.SMTP_PORT || 587);
  const defaultSecure = process.env.SMTP_SECURE === "true" || defaultPort === 465;
  const defaultFrom =
    process.env.SMTP_FROM?.trim() ||
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "HackIEEE <noreply@ieeenirma.org>";

  const primaryUser = process.env.SMTP_USER?.trim();
  const primaryPass = process.env.SMTP_PASS?.trim();
  if (
    (defaultHost || defaultService) &&
    isConfiguredValue(primaryUser) &&
    isConfiguredValue(primaryPass)
  ) {
    relays.push({
      id: "smtp-1",
      host: defaultHost || undefined,
      service: defaultService || undefined,
      port: defaultPort,
      secure: defaultSecure,
      user: primaryUser!,
      pass: primaryPass!,
      from: defaultFrom,
    });
  }

  for (let i = 2; i <= MAX_NUMBERED_RELAYS; i++) {
    const user = process.env[`SMTP_USER_${i}`]?.trim();
    const pass = process.env[`SMTP_PASS_${i}`]?.trim();
    const host = process.env[`SMTP_HOST_${i}`]?.trim() || defaultHost;
    const service = process.env[`SMTP_SERVICE_${i}`]?.trim() || defaultService;
    if (!((host || service) && isConfiguredValue(user) && isConfiguredValue(pass))) {
      continue;
    }
    const port = Number(process.env[`SMTP_PORT_${i}`] || defaultPort);
    const secureEnv = process.env[`SMTP_SECURE_${i}`];
    const secure = secureEnv !== undefined ? secureEnv === "true" : port === 465;
    const from = process.env[`SMTP_FROM_${i}`]?.trim() || defaultFrom;

    relays.push({
      id: `smtp-${i}`,
      host: host || undefined,
      service: service || undefined,
      port,
      secure,
      user: user!,
      pass: pass!,
      from,
    });
  }

  const rawJsonRelays = process.env.SMTP_RELAYS?.trim();
  if (rawJsonRelays) {
    try {
      const parsed = JSON.parse(rawJsonRelays) as Array<Partial<SmtpRelayConfig>>;
      if (Array.isArray(parsed)) {
        parsed.forEach((item, idx) => {
          if (
            (item.host || item.service || defaultHost || defaultService) &&
            isConfiguredValue(item.user) &&
            isConfiguredValue(item.pass)
          ) {
            const port = Number(item.port || defaultPort);
            relays.push({
              id: item.id || `smtp-json-${idx + 1}`,
              host: item.host || defaultHost || undefined,
              service: item.service || defaultService || undefined,
              port,
              secure: item.secure ?? port === 465,
              user: item.user!.trim(),
              pass: item.pass!.trim(),
              from: item.from?.trim() || defaultFrom,
            });
          }
        });
      }
    } catch (err) {
      console.warn("[Email Service: Nodemailer] Invalid SMTP_RELAYS JSON:", err);
    }
  }

  return relays;
}

function getOrCreateTransporter(relay: SmtpRelayConfig): Transporter {
  const usePool = process.env.SMTP_POOL === "true";
  const cacheKey = `${relay.id}:${relay.host || relay.service}:${relay.port}:${relay.user}:${usePool}`;

  const existing = transporterCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const transporter = nodemailer.createTransport({
    ...(relay.service ? { service: relay.service } : { host: relay.host }),
    port: relay.port,
    secure: relay.secure,
    pool: usePool,
    ...(usePool ? { maxConnections: 5, maxMessages: 100 } : {}),
    auth: {
      user: relay.user,
      pass: relay.pass,
    },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });

  transporterCache.set(cacheKey, transporter);
  return transporter;
}

/**
 * Shared Nodemailer SMTP transport (primary, with multi-relay round-robin & automatic failover)
 * and optional Resend fallback if no SMTP relay succeeds.
 * Note: Routes importing this module must run on the Node.js runtime (default in App Router),
 * because Nodemailer requires Node net/tls sockets.
 */
async function dispatchEmail({
  to,
  subject,
  html,
  text,
}: SendEmailPayload): Promise<EmailDispatchResult> {
  const replyTo =
    process.env.SMTP_REPLY_TO?.trim() ||
    process.env.RESEND_REPLY_TO?.trim() ||
    "deep@computer.org";

  // 1. Primary Transport: Nodemailer SMTP Relays (round-robin + automatic failover)
  const relays = getConfiguredSmtpRelays();
  if (relays.length > 0) {
    const startIdx = roundRobinIndex % relays.length;
    roundRobinIndex = (roundRobinIndex + 1) % relays.length;

    let lastError = "SMTP dispatch failed";
    for (let offset = 0; offset < relays.length; offset++) {
      const relay = relays[(startIdx + offset) % relays.length];
      try {
        const transporter = getOrCreateTransporter(relay);
        const info = await transporter.sendMail({
          from: relay.from,
          to,
          subject,
          html,
          text,
          ...(replyTo ? { replyTo } : {}),
        });

        console.log(
          `[Email Service: Nodemailer:${relay.id}] Sent "${subject}" to ${to} (${info.messageId})`
        );
        return {
          success: true,
          provider: "nodemailer",
          relay: relay.id,
          id: info.messageId,
        };
      } catch (smtpErr: unknown) {
        lastError = smtpErr instanceof Error ? smtpErr.message : "SMTP dispatch failed";
        console.warn(
          `[Email Service: Nodemailer:${relay.id}] Failed (${lastError}); trying next relay if available.`
        );
      }
    }

    // If Resend is not configured, return the SMTP failure directly
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (!isConfiguredValue(resendKey)) {
      return { success: false, provider: "nodemailer", error: lastError };
    }
  }

  // 2. Optional Fallback Transport: Resend API (when SMTP is not configured or all relays failed)
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (isConfiguredValue(resendKey)) {
    const fallbackFrom =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      process.env.SMTP_FROM?.trim() ||
      "HackIEEE <noreply@ieeenirma.org>";
    try {
      const resend = new Resend(resendKey);
      const result = await resend.emails.send({
        from: fallbackFrom,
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

/**
 * Verifies connectivity and authentication for all configured Nodemailer SMTP relays.
 */
export async function verifySmtpTransports(): Promise<
  Array<{ relay: string; ok: boolean; error?: string }>
> {
  const relays = getConfiguredSmtpRelays();
  return Promise.all(
    relays.map(async (relay) => {
      try {
        await getOrCreateTransporter(relay).verify();
        return { relay: relay.id, ok: true };
      } catch (err: unknown) {
        return {
          relay: relay.id,
          ok: false,
          error: err instanceof Error ? err.message : "Verification failed",
        };
      }
    })
  );
}

/**
 * Dispatches a batch of emails with bounded concurrency across rotated Nodemailer relays.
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
