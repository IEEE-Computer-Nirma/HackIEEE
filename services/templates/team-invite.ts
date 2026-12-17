export interface TeamInviteEmailData {
  inviteeEmail: string;
  teamName: string;
  teamCode: string;
  leaderName: string;
  leaderUniversity: string;
  message?: string;
  portalUrl: string;
}

export function renderTeamInviteEmail({
  teamName,
  teamCode,
  leaderName,
  leaderUniversity,
  message,
  portalUrl,
}: TeamInviteEmailData) {
  const subject = `Team Invite: Join "${teamName}" on HackIEEE 2027`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0906; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f3e6cf;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0b0906;">
    <tr>
      <td align="center" style="padding: 40px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 560px; background-color: #140e0a; border: 1px solid rgba(248, 207, 150, 0.18); border-radius: 20px; overflow: hidden;">
          <tr>
            <td style="padding: 36px 32px 16px; text-align: center;">
              <p style="margin: 0 0 8px; font-family: monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; color: #e2822f;">
                HackIEEE 2027 &bull; Team Invitation
              </p>
              <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #f8cf96;">
                You Have Been Invited
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 8px 32px 24px; font-size: 14px; line-height: 1.7; color: rgba(243, 230, 207, 0.88);">
              <p style="margin: 0 0 16px;">
                <strong>${leaderName}</strong> (${leaderUniversity}) has invited you to join team
                <strong style="color: #f8cf96;">${teamName}</strong> (<code>${teamCode}</code>) for the HackIEEE 2027 National 48-Hour Online Hackathon.
              </p>
              ${
                message
                  ? `<div style="padding: 14px 16px; border-left: 3px solid #e2822f; background-color: #0e0906; border-radius: 8px; margin-bottom: 18px; font-style: italic; color: #f3e6cf;">"${message}"</div>`
                  : ""
              }
              <p style="margin: 0 0 24px;">
                Sign in to your Participant Portal to accept or decline this invitation.
              </p>
              <div style="text-align: center;">
                <a href="${portalUrl}" style="display: inline-block; padding: 14px 28px; background-color: #f8cf96; color: #1d130a; font-weight: 700; font-size: 14px; text-decoration: none; border-radius: 999px;">
                  Open Participant Portal &rarr;
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding: 18px 32px 28px; border-top: 1px solid rgba(248, 207, 150, 0.12); text-align: center; font-size: 12px; color: rgba(243, 230, 207, 0.5);">
              IEEE Computer Society &bull; Nirma University &bull; HackIEEE 2027
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `You have been invited to join "${teamName}" (${teamCode}) on HackIEEE 2027 by ${leaderName} (${leaderUniversity}).\n${
    message ? `Note: "${message}"\n` : ""
  }\nRespond inside your Participant Portal: ${portalUrl}`;

  return { subject, html, text };
}
