import type { EmailMessage } from './email';

/** An email with a code. The texts are ours: never put anything a person typed in them. */
export function codeEmail(texts: {
  subject: string;
  title: string;
  /** What to do with the code. */
  intro: string;
  code: string;
  /** For people who didn't ask for it. */
  ignore: string;
}): Omit<EmailMessage, 'to'> {
  const { subject, title, intro, code, ignore } = texts;
  return {
    subject,
    text: `Your code is ${code}\n\n${intro}\n\n${ignore}\n`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#f6f6f4;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141414">
    <table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border:1px solid #e9eae6;border-radius:16px">
      <tr>
        <td style="padding:32px">
          <p style="margin:0 0 24px;font-size:22px;font-weight:800">begin</p>
          <h1 style="margin:0 0 8px;font-size:20px">${title}</h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#6e6e6b">${intro}</p>
          <p style="margin:0 0 24px;padding:16px;background:#fde3dc;border-radius:12px;font-size:32px;font-weight:700;letter-spacing:8px;text-align:center">${code}</p>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#6e6e6b">${ignore}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}
