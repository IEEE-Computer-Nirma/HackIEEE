export interface TrackThemeDeadlineEmailData {
  name: string;
  email: string;
  registrationId: string;
  portalUrl?: string;
  tracksUrl?: string;
  discordUrl?: string;
}

const DEFAULT_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://hack.ieeenirma.org"
).replace(/\/+$/, "");

const DEFAULT_PORTAL_URL = `${DEFAULT_SITE_URL}/portal`;
const DEFAULT_TRACKS_URL = `${DEFAULT_SITE_URL}/portal/tracks`;
const DEFAULT_DISCORD_URL = "https://discord.gg/gg6NkB7Kk";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderTrackThemeDeadlineEmail({
  name,
  registrationId,
  portalUrl = DEFAULT_PORTAL_URL,
  tracksUrl = DEFAULT_TRACKS_URL,
  discordUrl = DEFAULT_DISCORD_URL,
}: TrackThemeDeadlineEmailData) {
  const safeName = escapeHtml(name);
  const safeRegId = escapeHtml(registrationId);
  const safePortalUrl = escapeHtml(portalUrl);
  const safeTracksUrl = escapeHtml(tracksUrl);
  const safeDiscordUrl = escapeHtml(discordUrl);

  const subject = `Action Required: Select Your Track & Theme by Dec 31 | HackIEEE 2027 [${registrationId}]`;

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
                SWE Themes Released &bull; Track Lock Notice
              </p>
            </td>
          </tr>

          <!-- Deadline & Registration ID Pill -->
          <tr>
            <td style="padding: 6px 36px 22px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.22); border-radius: 14px; text-align: center; padding: 16px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 4px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; color: #e2822f;">
                      Track &amp; Theme Selection Deadline
                    </p>
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 18px; font-weight: 700; letter-spacing: 0.08em; color: #f8cf96;">
                      31 December 2026 &bull; 11:59 PM IST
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
                Detailed problem statement themes for the <strong>SWE (Software Engineering) Track</strong> are now live on the HackIEEE 2027 Portal alongside the <strong>ML Challenge</strong>. All teams must finalize their track and theme selection before <strong>31 December 2026 at 11:59 PM IST</strong> so judging panels can be assigned accurately.
              </p>
            </td>
          </tr>

          <!-- SWE Detailed Themes Card -->
          <tr>
            <td style="padding: 4px 36px 18px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.14); border-radius: 14px; overflow: hidden;">
                <tr>
                  <td style="padding: 12px 18px; border-bottom: 1px solid rgba(248, 207, 150, 0.12); background-color: rgba(248, 207, 150, 0.03);">
                    <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      Released SWE Themes (Unified Dev Prize Pool)
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.6; color: rgba(243, 230, 207, 0.86); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #fda4af;">1. Healthcare &amp; Accessibility</strong><br>
                    Developing inclusive software and assistive technologies for differently abled citizens.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.6; color: rgba(243, 230, 207, 0.86); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #6ee7b7;">2. Sustainability &amp; CleanTech</strong><br>
                    Building analytics tools to audit environmental impact and suggest data-driven decarbonization strategies for businesses.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.6; color: rgba(243, 230, 207, 0.86); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #7dd3fc;">3. FinTech &amp; Market Intelligence</strong><br>
                    Leveraging AI to analyze market dynamics, track volatility drivers, and uncover anomaly insights in financial markets.
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.6; color: rgba(243, 230, 207, 0.86);">
                    <strong style="color: #f8cf96;">ML Track: HackIEEE ML Challenge (Kaggle)</strong><br>
                    Single unified ML competition hosted on Kaggle (Team Leader Kaggle ID compulsory).
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Action Steps Card -->
          <tr>
            <td style="padding: 4px 36px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.14); border-radius: 14px; overflow: hidden;">
                <tr>
                  <td style="padding: 12px 18px; border-bottom: 1px solid rgba(248, 207, 150, 0.12); background-color: rgba(248, 207, 150, 0.03);">
                    <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      Action Required Before 31 Dec, 11:59 PM IST
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88); border-bottom: 1px solid rgba(248, 207, 150, 0.08);">
                    <strong style="color: #f8cf96;">Step 1. Complete Your Team &amp; Select Track / SWE Theme</strong><br>
                    Log in to <a href="${safePortalUrl}" style="color: #f8cf96; text-decoration: underline;">${safePortalUrl}</a>. If you are not in a team yet, create a squad (or a 1-member solo team) or join an open team. Team leaders must confirm <strong>ML</strong> or <strong>SWE + Theme</strong> under <strong>Tracks</strong> by <strong>31 Dec, 11:59 PM IST</strong> (no track/theme changes will be allowed after this cutoff).
                  </td>
                </tr>
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.65; color: rgba(243, 230, 207, 0.88);">
                    <strong style="color: #4ade80;">Step 2. Join Discord &amp; Verify Your Account (Mandatory)</strong><br>
                    Join <a href="${safeDiscordUrl}" style="color: #f8cf96; text-decoration: underline;">${safeDiscordUrl}</a>, click <strong>Link Discord</strong> in your Portal Overview to get your one-time code, and run <code style="font-family: ui-monospace, monospace; color: #f8cf96;">/verify</code> in <code style="font-family: ui-monospace, monospace; color: #f3e6cf;">#verify</code>. After your track/theme is selected, run <code style="font-family: ui-monospace, monospace; color: #f8cf96;">/sync</code> in <code style="font-family: ui-monospace, monospace; color: #f3e6cf;">#portal-support</code> to receive your track role.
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
                      Need help with team formation, track selection, or Discord verification? Reach out in <code style="font-family: ui-monospace, monospace; color: #f8cf96;">#portal-support</code> on Discord or email <a href="mailto:deep@computer.org" style="color: #f8cf96; text-decoration: underline; font-weight: 500;">deep@computer.org</a>.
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
                    <a href="${safeTracksUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 26px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #1d130a; text-decoration: none; border-radius: 9999px;">
                      Select Track &amp; Theme &rarr;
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
    `HACKIEEE 2027 | SWE Themes Released & Track Lock Notice`,
    `Deadline: 31 December 2026, 11:59 PM IST`,
    `Registration ID: ${registrationId}`,
    ``,
    `Dear ${name},`,
    ``,
    `Detailed problem statement themes for the SWE (Software Engineering) Track are now live alongside the ML Challenge. Please finalize your track and theme before 31 December 2026 at 11:59 PM IST.`,
    ``,
    `Released SWE Themes (Unified Dev Prize Pool):`,
    `1. Healthcare & Accessibility: Developing inclusive software and assistive technologies for differently abled citizens.`,
    `2. Sustainability & CleanTech: Building analytics tools to audit environmental impact and suggest data-driven decarbonization strategies for businesses.`,
    `3. FinTech & Market Intelligence: Leveraging AI to analyze market dynamics, track volatility drivers, and uncover anomaly insights in financial markets.`,
    `ML Track: HackIEEE ML Challenge (Kaggle) - Team Leader Kaggle ID compulsory.`,
    ``,
    `Action Required:`,
    `Step 1. Complete Your Team & Select Track / SWE Theme: ${tracksUrl} (or ${portalUrl})`,
    `Step 2. Join Discord & Verify (Mandatory): ${discordUrl} -> Link Discord in Portal -> /verify in #verify -> /sync in #portal-support`,
    ``,
    `Support: #portal-support on Discord or deep@computer.org`,
    `Organised by IEEE Computer Society Nirma University`,
  ].join("\n");

  return { subject, html, text };
}
