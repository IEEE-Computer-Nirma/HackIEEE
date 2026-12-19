// Branding typography and logo images are embedded as high-resolution PNG attachments (via CID)
// ensuring 100% reliable rendering across all email clients (including Gmail and Outlook which strip raw SVGs).

/**
 * Registration Confirmation Email Template
 * Strictly adheres to the HackIEEE Dune website aesthetic:
 * - Obsidian dark background (#0b0906 / #140e0a)
 * - Restrained warm sand gold (#f8cf96) and spice (#e2822f)
 * - Authentic Dune Rise vector wordmark
 * - Minimalist key-value record table (no bloat)
 * - Verified checkmark registration badge
 * - Single solid 'Add to Google Calendar' CTA button
 * - No em-dashes, 100% online hackathon copy
 */

export interface RegistrationEmailData {
  name: string;
  email: string;
  registrationId: string;
  college: string;
  degree?: string;
  branch?: string;
  yearOfStudy?: string;
  isIeeeMember?: boolean;
  ieeeMembershipNumber?: string;
  track?: string;
}

export function renderRegistrationEmail({
  name,
  email,
  registrationId,
  college,
  degree,
  branch,
  yearOfStudy,
  isIeeeMember,
  ieeeMembershipNumber,
}: RegistrationEmailData) {
  const subject = `Registration Confirmed: HackIEEE 2027 [${registrationId}]`;

  // Portal & Discord URLs
  const portalUrl = `${(
    process.env.NEXT_PUBLIC_SITE_URL || "https://hack.ieeenirma.org"
  ).replace(/\/+$/, "")}/portal`;
  const discordUrl = "https://discord.gg/gg6NkB7Kk";

  // Google Calendar Template URL
  const calendarUrl =
    "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    "&text=" +
    encodeURIComponent("HackIEEE 2027 | National 48-Hour Online Hackathon") +
    "&dates=20270102T043000Z/20270105T123000Z" +
    "&details=" +
    encodeURIComponent(
      `HackIEEE 2027 National 48-Hour Online Hackathon.\nRegistration ID: ${registrationId}\nParticipant: ${name}\nMode: Online Event.\n\nOrganised by IEEE Computer Society at Nirma University.`
    ) +
    "&location=" +
    encodeURIComponent("Online Event");

  // Format basic academic info with comma (no em-dashes)
  const degreeBranch = [degree, branch].filter(Boolean).join(", ");

  // Build basic information rows cleanly (preferred track removed)
  const basicInfo: { label: string; value: string }[] = [
    { label: "Participant Name", value: name },
    { label: "Registered Email", value: email },
    { label: "Institution / College", value: college },
  ];

  if (degreeBranch) {
    basicInfo.push({ label: "Degree & Branch", value: degreeBranch });
  }

  if (yearOfStudy) {
    basicInfo.push({ label: "Year of Study", value: yearOfStudy });
  }

  // Only display IEEE membership row if participant is actually an IEEE member
  if (isIeeeMember) {
    const membershipText = ieeeMembershipNumber
      ? `Active Member (#${ieeeMembershipNumber})`
      : "Active IEEE Member";
    basicInfo.push({ label: "IEEE Membership", value: membershipText });
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0906; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f3e6cf; -webkit-font-smoothing: antialiased;">
  <!-- Background Shell -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0b0906; min-height: 100vh;">
    <tr>
      <td align="center" style="padding: 44px 16px 56px;">
        <!-- Card Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; background-color: #140e0a; border: 1px solid rgba(248, 207, 150, 0.16); border-radius: 20px; overflow: hidden; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);">
          
          <!-- Header Section -->
          <tr>
            <td style="padding: 38px 36px 20px; text-align: center;">
              <!-- Eyebrow in Warm Gold -->
              <p style="margin: 0 0 10px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: #facc15;">
                IEEE Computer Society &bull; Nirma University
              </p>

              <!-- Main Title in Dune Warm Sand -->
              <h1 style="margin: 0 0 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 30px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #f8cf96; line-height: 1.2;">
                HACKIEEE 2027
              </h1>
              
              <!-- Clean Subtitle -->
              <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(243, 230, 207, 0.65);">
                National 48-Hour Online Hackathon
              </p>
            </td>
          </tr>

          <!-- Confirmation Badge Card -->
          <tr>
            <td style="padding: 6px 36px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.2); border-radius: 14px; text-align: center; padding: 20px 16px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 600; letter-spacing: 0.22em; text-transform: uppercase; color: rgba(243, 230, 207, 0.55);">
                      Official Confirmation ID
                    </p>
                    <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 24px; font-weight: 700; letter-spacing: 0.16em; color: #f8cf96;">
                      ${registrationId}
                    </p>
                    <p style="margin: 6px 0 0; font-size: 12px; font-weight: 600; color: #4ade80; letter-spacing: 0.04em;">
                      &#10003; Registration Confirmed
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Thank-You Letter -->
          <tr>
            <td style="padding: 4px 36px 20px; font-size: 14px; line-height: 1.75; color: rgba(243, 230, 207, 0.88);">
              <p style="margin: 0 0 14px; font-size: 16px; font-weight: 600; color: #f3e6cf;">
                Dear ${name},
              </p>
              <p style="margin: 0 0 14px;">
                Thank you for registering for <strong>HackIEEE 2027</strong>. We are thrilled to welcome you to our flagship national 48-hour online hackathon organised by IEEE Computer Society at Nirma University.
              </p>
              <p style="margin: 0;">
                Your participant registration is successfully confirmed and recorded in our portal. We can&apos;t wait to see the craftsmanship, innovation, and impact you bring to the hackathon!
              </p>
            </td>
          </tr>

          <!-- Basic Information Card -->
          <tr>
            <td style="padding: 10px 36px 20px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.12); border-radius: 12px; overflow: hidden;">
                <tr>
                  <td colspan="2" style="padding: 12px 18px; border-bottom: 1px solid rgba(248, 207, 150, 0.12); background-color: rgba(248, 207, 150, 0.03);">
                    <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      Participant Information
                    </span>
                  </td>
                </tr>
                ${basicInfo
                  .map(
                    (item, idx) => `
                <tr>
                  <td width="38%" style="padding: 11px 18px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; letter-spacing: 0.06em; color: rgba(243, 230, 207, 0.55); border-bottom: ${
                    idx < basicInfo.length - 1 ? "1px solid rgba(248, 207, 150, 0.08)" : "none"
                  }; vertical-align: top;">
                    ${item.label}
                  </td>
                  <td width="62%" style="padding: 11px 18px; font-size: 13px; font-weight: 500; color: #f3e6cf; border-bottom: ${
                    idx < basicInfo.length - 1 ? "1px solid rgba(248, 207, 150, 0.08)" : "none"
                  };">
                    ${item.value}
                  </td>
                </tr>`
                  )
                  .join("")}
              </table>
            </td>
          </tr>

          <!-- 'Next Steps: Portal & Discord' + Support Notice -->
          <tr>
            <td style="padding: 4px 36px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0e0906; border: 1px solid rgba(248, 207, 150, 0.14); border-radius: 14px; padding: 18px 22px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                      Next Steps: Portal &amp; Team Formation
                    </p>
                    <p style="margin: 0 0 10px; font-size: 12.5px; line-height: 1.6; color: rgba(243, 230, 207, 0.85);">
                      You can now log in to the <a href="${portalUrl}" style="color: #f8cf96; text-decoration: underline; font-weight: 600;">Participant Portal</a> using your registered email to create or join a team (1 to 4 members), select your track (ML or SWE), and manage team invites.
                    </p>

                    <div style="border-top: 1px solid rgba(248, 207, 150, 0.1); margin-top: 12px; padding-top: 12px;">
                      <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #4ade80;">
                        Mandatory: Join &amp; Verify on Discord
                      </p>
                      <p style="margin: 0; font-size: 12.5px; line-height: 1.6; color: rgba(243, 230, 207, 0.85);">
                        Please join the official HackIEEE Discord server (<a href="${discordUrl}" style="color: #f8cf96; text-decoration: underline; font-weight: 500;">${discordUrl}</a>), click <strong>Link Discord</strong> in your Portal Overview to generate a one-time code, and run <code style="font-family: ui-monospace, monospace; color: #f8cf96;">/verify</code> in <code style="font-family: ui-monospace, monospace; color: #f3e6cf;">#verify</code>.
                      </p>
                    </div>

                    <div style="border-top: 1px solid rgba(248, 207, 150, 0.1); margin-top: 14px; padding-top: 12px;">
                      <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #f8cf96;">
                        Stay Tuned
                      </p>
                      <p style="margin: 0; font-size: 12.5px; line-height: 1.6; color: rgba(243, 230, 207, 0.85);">
                        Official problem statements, challenge tracks, and event guidelines will be announced on <strong>December 20, 2026</strong>. Keep an eye on Discord and your registered inbox for all milestone releases.
                      </p>
                    </div>

                    <div style="border-top: 1px solid rgba(248, 207, 150, 0.1); margin-top: 14px; padding-top: 12px;">
                      <p style="margin: 0 0 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #ef4444;">
                        Support Note
                      </p>
                      <p style="margin: 0; font-size: 12.5px; line-height: 1.6; color: rgba(243, 230, 207, 0.85);">
                        For any query related to the Hackathon or if you need any support, please reply to or share it on <a href="mailto:deep@computer.org" style="color: #f8cf96; text-decoration: underline; font-weight: 500;">deep@computer.org</a>.
                      </p>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Action Buttons: Add to Calendar + Join Discord -->
          <tr>
            <td style="padding: 6px 36px 34px; text-align: center;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto;">
                <tr>
                  <td style="border-radius: 9999px; background-color: #f8cf96; text-align: center;">
                    <a
                      href="${calendarUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                      style="display: inline-block; padding: 13px 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #1d130a; text-decoration: none; border-radius: 9999px;"
                    >
                      Add to Calendar &rarr;
                    </a>
                  </td>
                  <td width="12"></td>
                  <td style="border-radius: 9999px; background-color: #5865F2; text-align: center;">
                    <a
                      href="${discordUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                      style="display: inline-block; padding: 13px 22px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #ffffff; text-decoration: none; border-radius: 9999px;"
                    >
                      Join Discord &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Minimalist Clean Footer (No contact address) -->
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

  // Plain Text Version (No em-dashes, 100% online hackathon)
  const text = `REGISTRATION CONFIRMED - HACKIEEE 2027
======================================================
Official Confirmation ID: ${registrationId}
Status: Confirmed

Dear ${name},

Thank you for registering for HackIEEE 2027! We are thrilled to welcome you to our national 48-hour online hackathon organised by IEEE Computer Society at Nirma University.

Your participant registration is successfully confirmed and recorded in our portal.

PARTICIPANT INFORMATION
------------------------------------------------------
${basicInfo.map((b) => `${b.label}: ${b.value}`).join("\n")}

NEXT STEPS: PORTAL, TEAM FORMATION & DISCORD (MANDATORY)
------------------------------------------------------
1. Log in to the Participant Portal (${portalUrl}) using your registered email to create or join a team (1 to 4 members) and select your track (ML or SWE).
2. Join the official HackIEEE Discord server (${discordUrl}), click "Link Discord" in your Portal Overview to generate a one-time code, and run /verify in #verify.

STAY TUNED
------------------------------------------------------
Official problem statements, challenge tracks, and event guidelines will be announced on December 20, 2026. Keep an eye on Discord and your registered inbox for all milestone releases.

SUPPORT & QUERIES:
For any query related to the Hackathon or if you need any support, please reply to or share it on deep@computer.org.

EVENT DETAILS
------------------------------------------------------
Event: HackIEEE 2027 (48-Hour Online Hackathon)
Dates: January 2-4, 2027
Mode: Online Event (Organised by IEEE Computer Society at Nirma University)

Add to Google Calendar:
${calendarUrl}

------------------------------------------------------
Organised by IEEE Computer Society at Nirma University
`;

  return { subject, html, text };
}
