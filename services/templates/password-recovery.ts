export interface PasswordRecoveryEmailData {
  name: string;
  email: string;
  resetUrl: string;
}

export function renderPasswordRecoveryEmail({
  name,
  resetUrl,
}: PasswordRecoveryEmailData) {
  const subject = "Reset Your HackIEEE 2027 Portal Password";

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
                HackIEEE 2027 &bull; Account Security
              </p>
              <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #f8cf96;">
                Set or Reset Your Password
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 8px 32px 24px; font-size: 14px; line-height: 1.7; color: rgba(243, 230, 207, 0.88);">
              <p style="margin: 0 0 14px;">Hello <strong>${name}</strong>,</p>
              <p style="margin: 0 0 22px;">
                We received a request to set or reset the password for your HackIEEE 2027 Participant Portal account. Click the secure button below to choose a new password.
              </p>
              <div style="text-align: center; margin-bottom: 22px;">
                <a href="${resetUrl}" style="display: inline-block; padding: 14px 28px; background-color: #f8cf96; color: #1d130a; font-weight: 700; font-size: 14px; text-decoration: none; border-radius: 999px;">
                  Set New Password &rarr;
                </a>
              </div>
              <p style="margin: 0; font-size: 12px; color: rgba(243, 230, 207, 0.55);">
                This single-use link expires shortly. If you did not request this change, you can safely ignore this email—your account remains protected.
              </p>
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

  const text = `Hello ${name},\n\nUse this secure single-use link to set or reset your HackIEEE 2027 Portal password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;

  return { subject, html, text };
}
