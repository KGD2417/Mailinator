import { brevo, BrevoError } from './client.js';

export type Addr = { email: string; name?: string };

export type MessageVersion = {
  to: Addr[];
  subject?: string;
  htmlContent?: string;
  textContent?: string;
  replyTo?: Addr;
};

export type SendPayload = {
  sender: Addr;
  to?: Addr[];
  replyTo?: Addr;
  subject: string;
  htmlContent: string;
  textContent?: string;
  headers?: Record<string, string>;
  tags?: string[];
  messageVersions?: MessageVersion[];
};

export type SendResult = { messageId?: string; messageIds?: string[] };

/**
 * Brevo caps a single POST /smtp/email at 2000 recipients across all
 * messageVersions (99 per version). We send one version per recipient, so this
 * is our per-request recipient ceiling. Kept below the hard cap for headroom.
 */
export const MAX_VERSIONS_PER_REQUEST = 500;

export const sendEmail = (payload: SendPayload) =>
  brevo<SendResult>('/smtp/email', { method: 'POST', body: payload });

/**
 * One personalized email per recipient in a single API call.
 *
 * Personalization is rendered by us (see lib/personalize.ts) and shipped as
 * per-version subject/htmlContent, so 1,284 recipients cost 3 HTTP requests
 * rather than 1,284.
 */
export async function sendBatch(args: {
  sender: Addr;
  replyTo?: Addr;
  /** Fallback content — Brevo requires globals for any field a version overrides. */
  subject: string;
  htmlContent: string;
  textContent?: string;
  headers?: Record<string, string>;
  tags?: string[];
  versions: MessageVersion[];
}): Promise<SendResult> {
  if (args.versions.length === 0) return { messageIds: [] };
  if (args.versions.length > MAX_VERSIONS_PER_REQUEST) {
    throw new BrevoError(
      `Batch of ${args.versions.length} exceeds the ${MAX_VERSIONS_PER_REQUEST} per-request limit`,
      400,
      'batch_too_large',
    );
  }
  return sendEmail({
    sender: args.sender,
    replyTo: args.replyTo,
    subject: args.subject,
    htmlContent: args.htmlContent,
    textContent: args.textContent,
    headers: args.headers,
    tags: args.tags,
    messageVersions: args.versions,
  });
}

/** Split an array into chunks of at most `size`. */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export type BrevoEventName =
  | 'delivered' | 'opened' | 'clicks' | 'hardBounces' | 'softBounces'
  | 'unsubscribed' | 'spam' | 'requests' | 'blocked' | 'invalid' | 'deferred' | 'error';

export type BrevoEvent = {
  email: string;
  event: string;
  messageId?: string;
  date?: string;
  subject?: string;
  reason?: string;
};

/** Transactional event log — the only delivery telemetry available for smtp/email sends. */
export const getEvents = (query: {
  limit?: number;
  offset?: number;
  messageId?: string;
  email?: string;
  event?: BrevoEventName;
  startDate?: string;
  endDate?: string;
  tags?: string;
}) => brevo<{ events: BrevoEvent[] }>('/smtp/statistics/events', { query });
