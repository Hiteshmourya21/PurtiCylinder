export interface OnboardingEmailParams {
  name: string;
  email: string;
  password: string;
  loginUrl: string;
  agencyName?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

// Plain string templating — one email, no template engine dependency
// justified for it. Keep this the only place the copy lives.
export function renderOnboardingEmail(params: OnboardingEmailParams): RenderedEmail {
  const greetingSubject = params.agencyName
    ? `Welcome to ${params.agencyName} on CylinderKhata`
    : 'Welcome to CylinderKhata';

  const text = [
    `Hi ${params.name},`,
    '',
    `Your account has been created. Here are your login details:`,
    '',
    `Email: ${params.email}`,
    `Password: ${params.password}`,
    `Login: ${params.loginUrl}`,
    '',
    `For security, we recommend changing your password after your first login (Settings > Change Password).`,
  ].join('\n');

  const html = `
    <p>Hi ${escapeHtml(params.name)},</p>
    <p>Your account has been created. Here are your login details:</p>
    <p>
      <strong>Email:</strong> ${escapeHtml(params.email)}<br/>
      <strong>Password:</strong> ${escapeHtml(params.password)}<br/>
      <strong>Login:</strong> <a href="${escapeHtml(params.loginUrl)}">${escapeHtml(params.loginUrl)}</a>
    </p>
    <p>For security, we recommend changing your password after your first login (Settings &gt; Change Password).</p>
  `.trim();

  return { subject: greetingSubject, html, text };
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
