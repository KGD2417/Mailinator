import { env } from '../env.js';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const unsubscribeUrl = (token: string) =>
  `${env.appUrl}/api/unsubscribe?token=${encodeURIComponent(token)}`;

/**
 * Marketing mail must carry sender identity + an unsubscribe mechanism. If the
 * author already placed {{UNSUBSCRIBE_URL}} we leave the HTML alone; otherwise
 * we append a compliant footer before sending.
 */
export function ensureCompliance(html: string, fromName: string, fromEmail: string): string {
  if (/UNSUBSCRIBE_URL/i.test(html)) return html;
  const footer = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:32px;border-top:1px solid #e5e7eb">
  <tr><td style="padding:20px 0;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#6b7280;text-align:center">
    <strong style="color:#374151">${escapeHtml(fromName)}</strong><br>
    You are receiving this because you connected with us or expressed interest in our services.<br>
    <a href="{{UNSUBSCRIBE_URL}}" style="color:#6b7280;text-decoration:underline">Unsubscribe</a>
    &nbsp;&middot;&nbsp;
    <a href="mailto:${escapeHtml(fromEmail)}" style="color:#6b7280;text-decoration:underline">${escapeHtml(fromEmail)}</a>
  </td></tr>
</table>`;
  return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${footer}</body>`) : html + footer;
}

/** Crude but adequate HTML -> text fallback for the plain-text part. */
export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6])>/gi, '\n\n')
    .replace(/<\/(tr|li)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Wrap bare content in a responsive email shell so previews match what lands in the inbox. */
export function wrapEmail(html: string): string {
  if (/<html/i.test(html)) return html;
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f6f7f9">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f7f9">
 <tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:12px;padding:32px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111827;font-size:15px;line-height:1.6">
   <tr><td>${html}</td></tr>
  </table>
 </td></tr>
</table>
</body></html>`;
}
