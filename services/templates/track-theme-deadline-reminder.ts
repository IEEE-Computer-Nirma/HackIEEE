/** Who the email is for. Each group gets its own opening and steps, in the design of the portal launch email. */
export type ReminderGroup =
  | "leader-no-track"
  | "leader-no-theme"
  | "no-team"
  | "member-no-track"
  | "member-no-theme";

export interface TrackThemeDeadlineEmailData {
  name: string;
  email: string;
  registrationId: string;
  group: ReminderGroup;
  teamName?: string;
  /** How many people the team has and how many it can still take. */
  teamSize?: number;
  openSeats?: number;
  /** Already verified on Discord, so the email only asks for /sync. */
  discordVerified?: boolean;
  /** The second and last email, sent just before the deadline. */
  lastReminder?: boolean;
}

// Always the live site: these emails are sent from a laptop, where the env may say localhost.
const SITE = "https://hack.ieeenirma.org";
const PORTAL_URL = `${SITE}/portal`;
const TRACKS_URL = `${SITE}/portal/tracks`;
const DISCORD_URL = "https://discord.gg/gg6NkB7Kk";
const YOUTUBE_URL = "https://www.youtube.com/@ieeecsnirma";

const SUBJECTS: Record<ReminderGroup, string> = {
  "leader-no-track": "Action Required: Choose Your Team's Track by 31 Dec",
  "leader-no-theme": "Action Required: Choose Your Team's SWE Theme by 31 Dec",
  "no-team": "Action Required: Create or Join a Team by 31 Dec",
  "member-no-track": "Your Team Has No Track Yet: Decide by 31 Dec",
  "member-no-theme": "Your Team Has No SWE Theme Yet: Decide by 31 Dec",
};

export const REMINDER_GROUPS = Object.keys(SUBJECTS) as ReminderGroup[];

/** The sending script recognises sent emails by subject, so keep it the same for everyone in a group. */
export function reminderSubject(group: ReminderGroup, lastReminder = false): string {
  return `${lastReminder ? "Last Reminder: " : ""}${SUBJECTS[group]} | HackIEEE 2027`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const LINK = "color: #f8cf96; text-decoration: underline;";
const code = (value: string) => `<code style="font-family: ui-monospace, monospace; color: #f8cf96;">${value}</code>`;
const brief = (path: string, name: string, color: string) =>
  `<a href="${SITE}/wiki/${path}" style="color: ${color}; text-decoration: underline;"><strong>${name}</strong></a>`;

const THEMES = [
  brief("health", "Healthcare &amp; Accessibility", "#fda4af"),
  brief("sustainability", "Sustainability &amp; CleanTech", "#6ee7b7"),
  brief("finance", "FinTech &amp; Market Intelligence", "#7dd3fc"),
];
const THEME_LIST = THEMES.map((theme) => `&bull; ${theme}`).join("<br>");
const TRACK_CHOICE = `&bull; ${brief("ml", "ML Challenge", "#f8cf96")}: one Kaggle competition. The Team Leader's Kaggle username is required.<br>&bull; <strong>SWE (Software Engineering)</strong> with one theme: ${THEMES[0]}, ${THEMES[1]} or ${THEMES[2]}.`;

function seatNote(teamSize: number, openSeats: number): string {
  if (openSeats <= 0) return "Your team is already full, so the theme is the only choice left.";
  const seats = `${openSeats} more ${openSeats === 1 ? "teammate" : "teammates"}`;
  return teamSize <= 1
    ? `You can compete solo, or invite up to ${seats} from the portal.`
    : `You can also invite up to ${seats} from the portal.`;
}

interface Step {
  title: string;
  body: string;
}

/** Everything that differs between the groups. Text is HTML; `team` and `email` arrive escaped. */
function groupContent(group: ReminderGroup, team: string, email: string, seats: string) {
  const signIn: Step = {
    title: "Sign In to the Participant Portal",
    body: `Visit <a href="${PORTAL_URL}" style="${LINK}">${PORTAL_URL}</a> and sign in using your registered email (<strong>${email}</strong>) with Google or your account password.`,
  };
  switch (group) {
    case "leader-no-track":
      return {
        label: "Track Selection",
        opening: `Your team ${team} has not chosen a track yet. Only you, as the Team Leader, can choose it. We need it to assign the right judges.`,
        steps: [signIn, { title: "Choose Your Track", body: `Open <strong>Tracks</strong> and choose one:<br>${TRACK_CHOICE}` }],
        cta: { label: "Choose Track", href: TRACKS_URL },
      };
    case "leader-no-theme":
      return {
        label: "SWE Theme Selection",
        opening: `Your team ${team} is on the SWE track, which now has three themes. Only you, as the Team Leader, can choose one. We need it to assign the right judges.`,
        steps: [signIn, { title: "Choose Your SWE Theme", body: `Open <strong>Tracks</strong> and choose one:<br>${THEME_LIST}<br>${seats}` }],
        cta: { label: "Choose Theme", href: TRACKS_URL },
      };
    case "no-team":
      return {
        label: "Team Formation",
        opening: "You are registered, but you are not in a team yet. You need a team and a track to take part, and going solo is fine.",
        steps: [
          signIn,
          {
            title: "Create or Join a Team (1 to 4 Members)",
            body: "Create a team (solo participants create a 1-member team) or send a join request to an open team.",
          },
          { title: "Choose Your Track", body: `The Team Leader chooses one under <strong>Tracks</strong>:<br>${TRACK_CHOICE}` },
        ],
        cta: { label: "Open Portal", href: PORTAL_URL },
      };
    case "member-no-track":
      return {
        label: "Track Selection",
        opening: `Your team ${team} has not chosen a track yet. Only your Team Leader can choose it, so please decide together and remind them.`,
        steps: [{ title: "Decide Your Track Together", body: `Pick one, then ask your Team Leader to choose it under <strong>Tracks</strong>:<br>${TRACK_CHOICE}` }],
        cta: { label: "View Tracks", href: TRACKS_URL },
      };
    case "member-no-theme":
      return {
        label: "SWE Theme Selection",
        opening: `Your team ${team} is on the SWE track, which now has three themes. Only your Team Leader can choose one, so please decide together and remind them.`,
        steps: [{ title: "Decide Your SWE Theme Together", body: `Pick one, then ask your Team Leader to choose it under <strong>Tracks</strong>:<br>${THEME_LIST}` }],
        cta: { label: "View Themes", href: TRACKS_URL },
      };
  }
}

/** The plain-text copy, made from the same HTML so the two can never differ. */
function toText(html: string): string {
  return html
    .replace(/<a href="(?:mailto:)?([^"]*)"[^>]*>(.*?)<\/a>/g, (_, href, label) => (label === href ? href : `${label} (${href})`))
    .replace(/<br>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&bull;/g, "-")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

export function renderTrackThemeDeadlineEmail({
  name,
  email,
  registrationId,
  group,
  teamName = "",
  teamSize = 1,
  openSeats = 0,
  discordVerified = false,
  lastReminder = false,
}: TrackThemeDeadlineEmailData) {
  const subject = reminderSubject(group, lastReminder);
  const content = groupContent(
    group,
    `<strong>${escapeHtml(teamName)}</strong>`,
    escapeHtml(email),
    seatNote(teamSize, openSeats)
  );
  const discordLink = `<a href="${DISCORD_URL}" style="${LINK}">${DISCORD_URL}</a>`;
  const steps: Step[] = [
    ...content.steps,
    discordVerified
      ? {
          title: "Update Your Discord Role",
          body: `You are already verified. Once your team has chosen, run ${code("/sync")} in ${code("#general")} on Discord to get your track role.`,
        }
      : {
          title: "Join &amp; Verify on Discord (Mandatory)",
          body: `Join ${discordLink}, click <strong>Link Discord</strong> in your Portal Overview to get a one-time code, and run ${code("/verify")} in ${code("#verify")}. Run ${code("/sync")} in ${code("#general")} whenever you update your team or track.`,
        },
  ];
  const support = `Need help with your team, track or Discord? Ask in ${code("#portal-support")} on Discord or email <a href="mailto:deep@computer.org" style="${LINK} font-weight: 500;">deep@computer.org</a>. Portal walkthrough and updates: <a href="${YOUTUBE_URL}" style="${LINK}">our YouTube channel</a>.`;
  const stepRows = steps
    .map(
      (step, i) => `
                <tr>
                  <td style="padding: 14px 18px; font-size: 13px; line-height: 1.65; color: #d8cbb7;${i < steps.length - 1 ? " border-bottom: 1px solid #231c13;" : ""}">
                    <strong style="color: ${i < steps.length - 1 ? "#f8cf96" : "#4ade80"};">Step ${i + 1}. ${step.title}</strong><br>
                    ${step.body}
                  </td>
                </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body bgcolor="#0b0906" style="margin: 0; padding: 0; background-color: #0b0906; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f3e6cf; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0b0906" style="background-color: #0b0906;">
    <tr>
      <td align="center" style="padding: 44px 16px 56px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#140e0a" style="max-width: 580px; background-color: #140e0a; border: 1px solid #362b1f; border-radius: 20px; overflow: hidden; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);">

          <!-- Header -->
          <tr>
            <td style="padding: 38px 36px 20px; text-align: center;">
              <p style="margin: 0 0 10px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: #facc15;">
                IEEE Computer Society &bull; Nirma University
              </p>
              <h1 style="margin: 0 0 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 30px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #f8cf96; line-height: 1.2;">
                HACKIEEE 2027
              </h1>
              <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #a49a89;">
                ${lastReminder ? "Last Reminder &bull; " : ""}${content.label}
              </p>
            </td>
          </tr>

          <!-- Deadline & Registration ID Pill -->
          <tr>
            <td style="padding: 6px 36px 22px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0e0906" style="background-color: #0e0906; border: 1px solid #443727; border-radius: 14px; text-align: center;">
                <tr>
                  <td style="padding: 16px; text-align: center;">
                    <p style="margin: 0 0 4px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; color: #e2822f;">
                      Deadline
                    </p>
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 18px; font-weight: 700; letter-spacing: 0.08em; color: #f8cf96;">
                      31 December 2026 &bull; 11:59 PM IST
                    </p>
                    <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; color: #998f7f;">
                      Registration ID: <strong style="color: #f3e6cf;">${escapeHtml(registrationId)}</strong>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Opening Note -->
          <tr>
            <td style="padding: 4px 36px 18px; font-size: 14px; line-height: 1.75; color: #d8ccb7;">
              <p style="margin: 0 0 12px; font-size: 16px; font-weight: 600; color: #f3e6cf;">
                Dear ${escapeHtml(name)},
              </p>
              <p style="margin: 0;">
                ${content.opening}
              </p>
            </td>
          </tr>

          <!-- Action Steps Card -->
          <tr>
            <td style="padding: 4px 36px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0e0906" style="background-color: #0e0906; border: 1px solid #31271c; border-radius: 14px; overflow: hidden;">
                <tr>
                  <td bgcolor="#150f0a" style="padding: 12px 18px; border-bottom: 1px solid #2d2319; background-color: #150f0a;">
                    <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      What You Need to Do
                    </span>
                  </td>
                </tr>${stepRows}
              </table>
            </td>
          </tr>

          <!-- Support Note -->
          <tr>
            <td style="padding: 4px 36px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#0e0906" style="background-color: #0e0906; border: 1px solid #31271c; border-radius: 14px;">
                <tr>
                  <td style="padding: 16px 20px;">
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #ef4444;">
                      Support Note
                    </p>
                    <p style="margin: 0; font-size: 12.5px; line-height: 1.6; color: #d1c5b1;">
                      ${support}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Primary CTAs -->
          <tr>
            <td style="padding: 4px 16px 24px; text-align: center;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="display: inline-table; margin: 0 4px 10px;">
                <tr>
                  <td bgcolor="#f8cf96" style="border-radius: 9999px; background-color: #f8cf96; text-align: center;">
                    <a href="${content.cta.href}" target="_blank" rel="noopener noreferrer" style="display: inline-block; white-space: nowrap; padding: 13px 26px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #1d130a; text-decoration: none; border-radius: 9999px;">
                      ${content.cta.label} &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="display: inline-table; margin: 0 4px 10px;">
                <tr>
                  <td bgcolor="#5865F2" style="border-radius: 9999px; background-color: #5865F2; text-align: center;">
                    <a href="${DISCORD_URL}" target="_blank" rel="noopener noreferrer" style="display: inline-block; white-space: nowrap; padding: 13px 22px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #ffffff; text-decoration: none; border-radius: 9999px;">
                      Join Discord &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="display: inline-table; margin: 0 4px 10px;">
                <tr>
                  <td bgcolor="#2a1f14" style="border-radius: 9999px; background-color: #2a1f14; text-align: center;">
                    <a href="${YOUTUBE_URL}" target="_blank" rel="noopener noreferrer" style="display: inline-block; white-space: nowrap; padding: 13px 22px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #f8cf96; text-decoration: none; border-radius: 9999px;">
                      YouTube &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td bgcolor="#0d0906" style="padding: 22px 36px 24px; border-top: 1px solid #282016; background-color: #0d0906; text-align: center; font-size: 11px; line-height: 1.6; color: #82796c;">
              <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: #bbb09d;">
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
    `HACKIEEE 2027 | ${content.label}`,
    `${lastReminder ? "Last reminder. " : ""}Deadline: 31 December 2026, 11:59 PM IST`,
    `Registration ID: ${registrationId}`,
    ``,
    `Dear ${name},`,
    ``,
    toText(content.opening),
    ``,
    ...steps.flatMap((step, i) => [`Step ${i + 1}. ${toText(step.title)}`, toText(step.body), ``]),
    `${content.cta.label}: ${content.cta.href}`,
    `Discord: ${DISCORD_URL}`,
    `YouTube: ${YOUTUBE_URL}`,
    ``,
    toText(support),
    `Organised by IEEE Computer Society Nirma University`,
  ].join("\n");

  return { subject, html, text };
}
