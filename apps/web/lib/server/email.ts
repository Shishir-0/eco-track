import { HttpError } from './http';

export function isEmailProviderConfigured(): boolean {
  const key = process.env.RESEND_API_KEY?.trim();
  return Boolean(key && !key.startsWith('replace_with_'));
}

export function isEmailVerificationRequired(): boolean {
  if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true') {
    if (process.env.NODE_ENV === 'production' && !isEmailProviderConfigured()) {
      throw new HttpError(
        503,
        'REQUIRE_EMAIL_VERIFICATION=true requires RESEND_API_KEY to be configured in production.',
      );
    }
    return true;
  }
  if (process.env.REQUIRE_EMAIL_VERIFICATION === 'false') return false;
  return isEmailProviderConfigured();
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; provider: 'resend' | 'none' }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith('replace_with_')) {
    return { sent: false, provider: 'none' };
  }

  const from = process.env.EMAIL_FROM || 'EcoTrack <onboarding@resend.dev>';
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

  if (!res.ok) {
    console.error('Resend email dispatch failed with status', res.status);
    return { sent: false, provider: 'resend' };
  }

  return { sent: true, provider: 'resend' };
}
