export interface PortalLaunchEmailData {
  name: string;
  email: string;
  registrationId: string;
  portalUrl?: string;
  discordUrl?: string;
}

const DEFAULT_PORTAL_URL = `${(
  process.env.NEXT_PUBLIC_SITE_URL || "https://hack.ieeenirma.org"
).replace(/\/+$/, "")}/portal`;

const DEFAULT_DISCORD_URL = "https://discord.gg/gg6NkB7Kk";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderPortalLaunchEmail({
  name,
  email,
  registrationId,
  portalUrl = DEFAULT_PORTAL_URL,
  discordUrl = DEFAULT_DISCORD_URL,
}: PortalLaunchEmailData) {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeRegId = escapeHtml(registrationId);
  const safePortalUrl = escapeHtml(portalUrl);
  const safeDiscordUrl = escapeHtml(discordUrl);

  const subject = `Action Required: Form Your Team & Join Discord | HackIEEE 2027 [${registrationId}]`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0906; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f3e6cf; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0b0906; min-height: 100vh;">
    <tr>
      <td align="center" style="padding: 44px 16px 56px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #140e0a; border: 1px solid rgba(248, 207, 150, 0.16); border-radius: 20px; overflow: hidden; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);">

          <!-- Header -->
          <tr>
            <td style="padding: 38px 36px 20px; text-align: center;">
              <p style="margin: 0 0 10px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: #facc15;">
                IEEE Computer Society &bull; Nirma University
              </p>
              <h1 style="margin: 0 0 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 30px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #f8cf96; line-height: 1.2;">
                HACKIEEE 2027
              </h1>
              <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(243, 230, 207, 0.65);">
                Participant Portal &amp; Discord Onboarding
              </p>
            </td>
          </tr>

          <!-- Registration ID Pill -->
          <tr>
            <td style="padding: 6px 36px 22px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.2); border-radius: 14px; text-align: center; padding: 16px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 4px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 600; letter-spacing: 0.22em; text-transform: uppercase; color: rgba(243, 230, 207, 0.55);">
                      Your Registration ID
                    </p>
                    <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 20px; font-weight: 700; letter-spacing: 0.16em; color: #f8cf96;">
                      ${safeRegId}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Opening Note -->
          <tr>
            <td style="padding: 4px 36px 18px; font-size: 14px; line-height: 1.75; color: rgba(243, 230, 207, 0.88);">
              <p style="margin: 0 0 12px; font-size: 16px; font-weight: 600; color: #f3e6cf;">
                Dear ${safeName},
              </p>
              <p style="margin: 0;">
                The <strong>HackIEEE 2027 Participant Portal</strong> is now live. All registered participants are required to complete team formation, track selection, and Discord verification before the hackathon lock deadline. Please follow the steps below in order.
              </p>
            </td>
          </tr>

          <!-- Procedural Steps Card -->
          <tr>
            <td style="padding: 8px 36px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.14); border-radius: 14px; overflow: hidden;">
                <tr>
                  <td style="padding: 12px 18px; border-bottom: 1px solid rgba(248, 207, 150, 0.12); background-color: rgba(248, 207, 150, 0.03);">
                    <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      Required Onboarding Procedure
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 16px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #f8cf96;">Step 1. Sign In to the Participant Portal</strong><br>
                    Visit <a href="${safePortalUrl}" style="color: #f8cf96; text-decoration: underline;">${safePortalUrl}</a> and sign in using your registered email (<strong>${safeEmail}</strong>) with Google or your account password.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 16px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #f8cf96;">Step 2. Form or Join Your Team (1 to 4 Members)</strong><br>
                    Create a new team (solo participants create a 1-member team) or send a join request to an open squad. Team leaders can invite teammates and manage requests directly from the portal.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 16px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #f8cf96;">Step 3. Select Your Track (ML or SWE)</strong><br>
                    Team leaders must choose between <strong>ML (Machine Learning)</strong> and <strong>SWE (Software Engineering)</strong> under the Tracks tab. Note that the ML track requires the Team Leader&apos;s Kaggle username.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 16px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88);">
                    <strong style="color: #4ade80;">Step 4. Join &amp; Verify on Discord (Mandatory)</strong><br>
                    Join the official Discord server (<a href="${safeDiscordUrl}" style="color: #f8cf96; text-decoration: underline;">${safeDiscordUrl}</a>), click <strong>Link Discord</strong> in your Portal Overview to generate a one-time code, and run <code style="font-family: ui-monospace, monospace; color: #f8cf96;">/verify</code> in the <code style="font-family: ui-monospace, monospace; color: #f3e6cf;">#verify</code> channel. Use <code style="font-family: ui-monospace, monospace; color: #f8cf96;">/sync</code> in <code style="font-family: ui-monospace, monospace; color: #f3e6cf;">#portal-support</code> whenever you update your team or track.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Support Note -->
          <tr>
            <td style="padding: 4px 36px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.14); border-radius: 14px; padding: 16px 20px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #ef4444;">
                      Support Note
                    </p>
                    <p style="margin: 0; font-size: 12.5px; line-height: 1.6; color: rgba(243, 230, 207, 0.85);">
                      For any issues with portal access, team formation, or Discord verification, ask in <code style="font-family: ui-monospace, monospace; color: #f8cf96;">#portal-support</code> on Discord or email <a href="mailto:deep@computer.org" style="color: #f8cf96; text-decoration: underline; font-weight: 500;">deep@computer.org</a>.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Primary CTAs -->
          <tr>
            <td style="padding: 4px 36px 34px; text-align: center;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto;">
                <tr>
                  <td style="border-radius: 9999px; background-color: #f8cf96; text-align: center;">
                    <a href="${safePortalUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 26px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #1d130a; text-decoration: none; border-radius: 9999px;">
                      Open Participant Portal &rarr;
                    </a>
                  </td>
                  <td width="12"></td>
                  <td style="border-radius: 9999px; background-color: #5865F2; text-align: center;">
                    <a href="${safeDiscordUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 22px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #ffffff; text-decoration: none; border-radius: 9999px;">
                      Join Discord &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 22px 36px 24px; border-top: 1px solid rgba(248, 207, 150, 0.1); background-color: #0d0906; text-align: center; font-size: 11px; line-height: 1.6; color: rgba(243, 230, 207, 0.5);">
              <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(243, 230, 207, 0.75);">
                Organised by <span style="color: #facc15; font-weight: 700;">IEEE Computer Society Nirma University</span>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `HACKIEEE 2027 | Participant Portal & Discord Onboarding`,
    `Registration ID: ${registrationId}`,
    ``,
    `Dear ${name},`,
    ``,
    `The HackIEEE 2027 Participant Portal is now live. Please complete the following steps in order:`,
    ``,
    `Step 1. Sign In to the Participant Portal`,
    `Visit ${portalUrl} and sign in using your registered email (${email}) with Google or your password.`,
    ``,
    `Step 2. Form or Join Your Team (1 to 4 Members)`,
    `Create a new team (solo participants create a 1-member team) or send a join request to an open squad.`,
    ``,
    `Step 3. Select Your Track (ML or SWE)`,
    `Team leaders must select ML or SWE under the Tracks tab (ML requires the Team Leader's Kaggle username).`,
    ``,
    `Step 4. Join & Verify on Discord (Mandatory)`,
    `Join ${discordUrl}, click "Link Discord" in your Portal Overview to generate a one-time code, and run /verify in #verify. Use /sync in #portal-support whenever you update your team or track.`,
    ``,
    `Support: Ask in #portal-support on Discord or email deep@computer.org.`,
    ``,
    `Organised by IEEE Computer Society Nirma University`,
  ].join("\n");

  return { subject, html, text };
}
