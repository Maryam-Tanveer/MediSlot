interface TransactionalEmailInput {
  to: string;
  subject: string;
  html: string;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Sends a transactional email via Resend REST API when `RESEND_API_KEY` is configured.
 * Silently no-ops in environments without email credentials so in-app alerts keep working.
 */
export async function sendTransactionalEmail(input: TransactionalEmailInput): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;

  const from = process.env.EMAIL_FROM?.trim() || 'MediSlot Hospital <onboarding@resend.dev>';

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('Email delivery skipped:', err instanceof Error ? err.message : err);
    return false;
  }
}

export function buildNotificationEmailHtml(title: string, body: string): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 20px; border: 1px solid #e4e4e7; border-radius: 10px;">
      <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; color: #0d9488;">MEDISLOT HOSPITAL OPD</p>
      <h2 style="margin: 0 0 12px; font-size: 18px; color: #18181b;">${escapeHtml(title)}</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3f46;">${escapeHtml(body)}</p>
      <p style="margin: 0; font-size: 12px; color: #71717a;">Sign in to your MediSlot portal to view full details.</p>
    </div>
  `.trim();
}
