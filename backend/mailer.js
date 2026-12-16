const RESEND_URL = "https://api.resend.com/emails";

async function sendPasswordResetEmail(to, resetLink) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");

  const res = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || "Vision <noreply@greeman.in>",
      to: [to],
      subject: "Reset your Vision password",
      text: `Someone asked to reset the password for your Vision account.\n\nReset it here (valid for 30 minutes):\n${resetLink}\n\nIf this wasn't you, ignore this email. Your password won't change.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px">
  <h2 style="margin:0 0 12px">Reset your Vision password</h2>
  <p>Someone asked to reset the password for your Vision account.</p>
  <p><a href="${resetLink}" style="display:inline-block;padding:10px 18px;background:#222;color:#fff;border-radius:6px;text-decoration:none">Reset password</a></p>
  <p style="color:#666;font-size:13px">This link is valid for 30 minutes. If this wasn't you, ignore this email. Your password won't change.</p>
</div>`,
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

module.exports = { sendPasswordResetEmail };
