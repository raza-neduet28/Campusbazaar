import { config } from '../config.js';

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildResetEmail({ name, resetUrl }) {
  const displayName = escapeHtml(name || 'there');
  const safeUrl = escapeHtml(resetUrl);
  return {
    subject: 'Reset your CampusBazaar password',
    text: `Hi ${name || 'there'},\n\nWe received a request to reset your CampusBazaar password. Open this link within the next hour to choose a new password:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n\n— CampusBazaar`,
    html: `
      <div style="font-family:'Segoe UI',Arial,sans-serif;line-height:1.6;color:#10231c;max-width:520px;margin:0 auto;padding:24px">
        <h2 style="margin:0 0 12px;color:#185e43">CampusBazaar password reset</h2>
        <p>Hi ${displayName},</p>
        <p>We received a request to reset your password. This link is valid for <strong>1 hour</strong>:</p>
        <p style="margin:22px 0">
          <a href="${safeUrl}" style="display:inline-block;background:#185e43;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">Choose a new password</a>
        </p>
        <p style="font-size:13px;color:#5b6b64">If the button doesn't work, paste this link into your browser:<br />${safeUrl}</p>
        <p style="font-size:13px;color:#5b6b64">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
  };
}

/**
 * Sends the password-reset email through Resend when RESEND_API_KEY is set.
 * Without a key (local development / first deploy) the reset link is logged
 * to the server console so the flow can still be tested end to end.
 */
export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!config.resend.apiKey) {
    console.warn(`[email:dev] No RESEND_API_KEY configured. Password reset link for ${to}: ${resetUrl}`);
    return { delivered: false, reason: 'not_configured' };
  }

  const message = buildResetEmail({ name, resetUrl });
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resend.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.resend.from,
        to: [to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('Resend email failed:', response.status, detail.slice(0, 300));
      console.warn(`[email:fallback] Password reset link for ${to}: ${resetUrl}`);
      return { delivered: false, reason: 'provider_error' };
    }
    return { delivered: true };
  } catch (error) {
    console.error('Resend email request failed:', error?.message || error);
    console.warn(`[email:fallback] Password reset link for ${to}: ${resetUrl}`);
    return { delivered: false, reason: 'network_error' };
  }
}
