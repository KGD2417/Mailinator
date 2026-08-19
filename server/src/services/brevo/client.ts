import { env, hasApiKey } from '../../env.js';

// Overridable so the send path can be pointed at a local mock during verification.
const BASE = process.env.BREVO_API_BASE?.trim() || 'https://api.brevo.com/v3';

export class BrevoError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'BrevoError';
  }
}

/**
 * Single choke point for every Brevo HTTP call. The API key lives here and
 * nowhere else — it is never returned to a route handler or logged.
 */
export async function brevo<T>(
  path: string,
  init: { method?: string; body?: unknown; query?: Record<string, string | number | undefined> } = {},
): Promise<T> {
  if (!hasApiKey()) {
    throw new BrevoError('BREVO_API_KEY is not configured in the backend .env file', 401, 'no_api_key');
  }

  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(init.query ?? {})) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }

  const res = await fetch(url, {
    method: init.method ?? 'GET',
    headers: {
      'api-key': env.brevoApiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

  const text = await res.text();
  const data = text ? safeJson(text) : null;

  if (!res.ok) {
    const message =
      (data as { message?: string } | null)?.message ?? `Brevo request failed (${res.status})`;
    throw new BrevoError(message, res.status, (data as { code?: string } | null)?.code);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

export type BrevoAccount = {
  email: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  plan?: { type: string; credits?: number; creditsType?: string }[];
};

export const getAccount = () => brevo<BrevoAccount>('/account');

export type BrevoSender = { id: number; name: string; email: string; active: boolean };
export const listSenders = () => brevo<{ senders: BrevoSender[] }>('/senders');
export const listDomains = () =>
  brevo<{ domains: { domain: string; authenticated: boolean; verified: boolean }[] }>('/senders/domains');
