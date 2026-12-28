import type { EmailMessage } from '../../lib/email';

/**
 * The email with the code. It holds nothing the account's owner typed (such as their name):
 * anyone can sign up with someone else's address, and could otherwise write to them through us.
 */
export function codeEmail(code: string, minutes: number): Omit<EmailMessage, 'to'> {
  const ignore = "If you didn't join Begin, you can ignore this email.";
  return {
    subject: `${code} is your Begin code`,
    text: `Your code is ${code}\n\nEnter it on Begin to confirm your email. It works for ${minutes} minutes.\n\n${ignore}\n`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#f6f6f4;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141414">
    <table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border:1px solid #e9eae6;border-radius:16px">
      <tr>
        <td style="padding:32px">
          <p style="margin:0 0 24px;font-size:22px;font-weight:800">begin</p>
          <h1 style="margin:0 0 8px;font-size:20px">Confirm your email</h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#6e6e6b">Enter this code on Begin. It works for ${minutes} minutes.</p>
          <p style="margin:0 0 24px;padding:16px;background:#fde3dc;border-radius:12px;font-size:32px;font-weight:700;letter-spacing:8px;text-align:center">${code}</p>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#6e6e6b">${ignore}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}
