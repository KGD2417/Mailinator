import { env } from '../env.js';
import type { Addr } from '../services/brevo/email.js';

/**
 * The From address must stay on the authenticated domain (trisparc.co) — it may
 * not have a mailbox. Replies are routed by a separate Reply-To header.
 */
export function resolveSender(campaign?: { fromName?: string | null; fromEmail?: string | null }): Addr {
  return {
    name: campaign?.fromName || env.senderName,
    email: campaign?.fromEmail || env.senderEmail,
  };
}

export function resolveReplyTo(campaign?: { replyTo?: string | null }): Addr | undefined {
  const email = campaign?.replyTo || env.replyTo;
  return email ? { email } : undefined;
}
