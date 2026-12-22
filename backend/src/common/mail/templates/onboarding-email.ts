export interface OnboardingEmailParams {
  name: string;
  email: string;
  password: string;
  loginUrl: string;
  agencyName?: string;
  supportEmail?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

// Brand colors from Logo.png (dark navy + green accent). The logo image
// itself isn't embedded here — it's a 1.5MB/1403x1536 PNG, much too large to
// inline as base64 in a transactional email (bloats every send and risks
// Gmail's clip-at-102KB behavior) and there's no asset-hosting pipeline yet
// to serve a small optimized version from a URL instead. A text wordmark in
// the brand color reads the same as a real branded email — the reference
// layout this follows uses plain text in its header too, not a logo image.
const BRAND_NAVY = '#0f1b3d';
const BRAND_LINK = '#2563eb';

export function renderOnboardingEmail(params: OnboardingEmailParams): RenderedEmail {
  const subject = params.agencyName
    ? `Welcome to ${params.agencyName} on CylinderKhata`
    : 'Welcome to CylinderKhata';
  const year = new Date().getFullYear();
  const intro = params.agencyName
    ? `You've been added to <strong>${escapeHtml(params.agencyName)}</strong>. Here are your login details to get started:`
    : `Your account has been created. Here are your login details to get started:`;
  const introText = params.agencyName
    ? `You've been added to ${params.agencyName}. Here are your login details to get started:`
    : `Your account has been created. Here are your login details to get started:`;

  const text = [
    `Welcome to CylinderKhata, ${params.name}!`,
    '',
    introText,
    '',
    `Email: ${params.email}`,
    `Password: ${params.password}`,
    `Login: ${params.loginUrl}`,
    '',
    `For security, we recommend changing your password after your first login (Settings > Change Password).`,
    ...(params.supportEmail ? ['', `Need help? Contact us at ${params.supportEmail}`] : []),
  ].join('\n');

  const html = `
    <div style="max-width:480px;margin:0 auto;font-family:Arial,Helvetica,sans-serif;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
      <div style="background:${BRAND_NAVY};padding:20px 24px;">
        <span style="color:#ffffff;font-size:20px;font-weight:700;">CylinderKhata</span>
      </div>
      <div style="background:#ffffff;padding:24px;">
        <h1 style="font-size:20px;margin:0 0 16px;color:#111827;">Welcome to CylinderKhata, ${escapeHtml(params.name)}!</h1>
        <p style="font-size:14px;color:#374151;line-height:1.5;margin:0 0 20px;">${intro}</p>
        <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:16px;margin-bottom:20px;font-size:14px;color:#111827;line-height:1.9;">
          <div><strong>Email:</strong> ${escapeHtml(params.email)}</div>
          <div><strong>Password:</strong> ${escapeHtml(params.password)}</div>
          <div><strong>Login:</strong> <a href="${escapeHtml(params.loginUrl)}" style="color:${BRAND_LINK};">${escapeHtml(params.loginUrl)}</a></div>
        </div>
        <p style="font-size:13px;color:#6b7280;margin:0;">For security, we recommend changing your password after your first login (Settings &gt; Change Password).</p>
      </div>
      ${
        params.supportEmail
          ? `<div style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:16px 24px;font-size:12px;color:#6b7280;">
        Need help? Contact us at <a href="mailto:${escapeHtml(params.supportEmail)}" style="color:${BRAND_LINK};">${escapeHtml(params.supportEmail)}</a><br/>
        &copy; ${year} CylinderKhata. All rights reserved.
      </div>`
          : `<div style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:16px 24px;font-size:12px;color:#6b7280;">
        &copy; ${year} CylinderKhata. All rights reserved.
      </div>`
      }
    </div>
  `.trim();

  return { subject, html, text };
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
