export interface FinalTeamFormationEmailData {
  name: string;
  email: string;
  registrationId: string;
  portalUrl?: string;
  createTeamUrl?: string;
  joinTeamUrl?: string;
  discordUrl?: string;
}

const DEFAULT_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://hack.ieeenirma.org"
).replace(/\/+$/, "");

const DEFAULT_PORTAL_URL = `${DEFAULT_SITE_URL}/portal`;
const DEFAULT_CREATE_URL = `${DEFAULT_SITE_URL}/portal/create`;
const DEFAULT_JOIN_URL = `${DEFAULT_SITE_URL}/portal/join`;
const DEFAULT_DISCORD_URL = "https://discord.gg/gg6NkB7Kk";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderFinalTeamFormationEmail({
  name,
  registrationId,
  portalUrl = DEFAULT_PORTAL_URL,
  createTeamUrl = DEFAULT_CREATE_URL,
  joinTeamUrl = DEFAULT_JOIN_URL,
  discordUrl = DEFAULT_DISCORD_URL,
}: FinalTeamFormationEmailData) {
  const safeName = escapeHtml(name);
  const safeRegId = escapeHtml(registrationId);
  const safePortalUrl = escapeHtml(portalUrl);
  const safeCreateUrl = escapeHtml(createTeamUrl);
  const safeJoinUrl = escapeHtml(joinTeamUrl);
  const safeDiscordUrl = escapeHtml(discordUrl);

  const subject = `Final Reminder: Form a Team Before Jan 2, 8:00 AM IST | HackIEEE 2027 [${registrationId}]`;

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
              <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #ef4444;">
                Final Team Formation Warning
              </p>
            </td>
          </tr>

          <!-- Deadline Pill -->
          <tr>
            <td style="padding: 6px 36px 22px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 14px; text-align: center; padding: 16px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 4px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; color: #ef4444;">
                      Team Formation Locks Permanently
                    </p>
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 18px; font-weight: 700; letter-spacing: 0.08em; color: #f8cf96;">
                      2 January 2027 &bull; 8:00 AM IST
                    </p>
                    <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: rgba(243, 230, 207, 0.6);">
                      Registration ID: <strong style="color: #f3e6cf;">${safeRegId}</strong>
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
                Our records show that you have registered for <strong>HackIEEE 2027</strong>, but you are <strong>not part of any team</strong> yet. Team formation will be permanently blocked on <strong>2 January 2027 at 8:00 AM IST</strong>.
              </p>
            </td>
          </tr>

          <!-- Eligibility Warning Box -->
          <tr>
            <td style="padding: 4px 36px 18px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 14px; padding: 16px 20px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #ef4444;">
                      Important Eligibility Notice
                    </p>
                    <p style="margin: 0; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.92);">
                      Participants who are not in a team before <strong>2 January 2027, 8:00 AM IST</strong> will <strong>not receive a HackIEEE 2027 participation certificate</strong> and will <strong>not be eligible for Kiro credits</strong>.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Action Steps -->
          <tr>
            <td style="padding: 4px 36px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.14); border-radius: 14px; overflow: hidden;">
                <tr>
                  <td style="padding: 12px 18px; border-bottom: 1px solid rgba(248, 207, 150, 0.12); background-color: rgba(248, 207, 150, 0.03);">
                    <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      Complete Before 2 Jan, 8:00 AM IST
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #f8cf96;">Step 1. Create a Team (or Solo Squad) or Join One</strong><br>
                    Log in to <a href="${safePortalUrl}" style="color: #f8cf96; text-decoration: underline;">${safePortalUrl}</a>. Participating solo? Simply create a <strong>1-member team</strong> on <a href="${safeCreateUrl}" style="color: #f8cf96; text-decoration: underline;">Create Team</a>, or request to join an open squad on <a href="${safeJoinUrl}" style="color: #f8cf96; text-decoration: underline;">Join Team</a>.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #f8cf96;">Step 2. Select Your Track &amp; Theme</strong><br>
                    Choose either the <strong>ML Challenge (Kaggle)</strong> or <strong>SWE Track</strong> (Healthcare &amp; Accessibility, Sustainability &amp; CleanTech, or FinTech &amp; Market Intelligence).
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88);">
                    <strong style="color: #4ade80;">Step 3. Join Discord &amp; Verify</strong><br>
                    Join <a href="${safeDiscordUrl}" style="color: #f8cf96; text-decoration: underline;">${safeDiscordUrl}</a>, click <strong>Link Discord</strong> on your Portal Overview, and run <code style="font-family: ui-monospace, monospace; color: #f8cf96;">/verify</code> in <code style="font-family: ui-monospace, monospace; color: #f3e6cf;">#verify</code>.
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
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      Need Help?
                    </p>
                    <p style="margin: 0; font-size: 12.5px; line-height: 1.6; color: rgba(243, 230, 207, 0.85);">
                      Looking for teammates? Post in <code style="font-family: ui-monospace, monospace; color: #f8cf96;">#looking-for-team</code> on Discord, ask in <code style="font-family: ui-monospace, monospace; color: #f8cf96;">#portal-support</code>, or email <a href="mailto:deep@computer.org" style="color: #f8cf96; text-decoration: underline; font-weight: 500;">deep@computer.org</a>.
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
                    <a href="${safeCreateUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #1d130a; text-decoration: none; border-radius: 9999px;">
                      Create / Join Team &rarr;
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
    `HACKIEEE 2027 | Final Team Formation Warning`,
    `Team Formation Locks: 2 January 2027, 8:00 AM IST`,
    `Registration ID: ${registrationId}`,
    ``,
    `Dear ${name},`,
    ``,
    `You are registered for HackIEEE 2027, but you are not in any team yet. Team formation will be permanently blocked on 2 January 2027 at 8:00 AM IST.`,
    ``,
    `IMPORTANT ELIGIBILITY NOTICE:`,
    `Participants not in a team before 2 January 2027, 8:00 AM IST will NOT receive a participation certificate and will NOT be eligible for Kiro credits.`,
    ``,
    `What to do now:`,
    `1. Create a team (or a 1-member solo team) at ${createTeamUrl} or join an open team at ${joinTeamUrl}.`,
    `2. Select your track (ML Challenge or SWE + Theme) in ${portalUrl}.`,
    `3. Join Discord (${discordUrl}), click "Link Discord" in your Portal Overview, and run /verify in #verify.`,
    ``,
    `Support: #portal-support on Discord or deep@computer.org`,
    `Organised by IEEE Computer Society Nirma University`,
  ].join("\n");

  return { subject, html, text };
}
