/**
 * Personalization: {{VAR}} and {{VAR | default: "fallback"}}
 *
 * We render server-side rather than relying on Brevo's template language so the
 * fallback syntax behaves exactly as previewed in the composer.
 */

const TOKEN = /\{\{\s*([A-Za-z0-9_.]+)\s*(?:\|\s*default\s*:\s*(?:"([^"]*)"|'([^']*)'|([^}]*?))\s*)?\}\}/g;

export type Vars = Record<string, string | null | undefined>;

export function render(template: string, vars: Vars): string {
  if (!template) return '';
  return template.replace(TOKEN, (_m, name: string, dq?: string, sq?: string, bare?: string) => {
    const value = vars[name.toUpperCase()];
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value);
    return (dq ?? sq ?? bare ?? '').trim();
  });
}

/** Every variable referenced in a piece of content, for the composer's hints. */
export function usedVariables(template: string): string[] {
  const out = new Set<string>();
  for (const m of template.matchAll(TOKEN)) out.add(m[1].toUpperCase());
  return [...out];
}

type ContactLike = {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  industry?: string | null;
  phone?: string | null;
  website?: string | null;
  city?: string | null;
  country?: string | null;
  attributes?: string | null;
};

/** Standard Brevo-style attribute names + any custom attributes stored on the contact. */
export function contactVars(c: ContactLike, extra: Vars = {}): Vars {
  let custom: Record<string, unknown> = {};
  try {
    custom = JSON.parse(c.attributes || '{}') ?? {};
  } catch {
    custom = {};
  }
  const vars: Vars = {};
  for (const [k, v] of Object.entries(custom)) vars[k.toUpperCase()] = v == null ? '' : String(v);
  Object.assign(vars, {
    EMAIL: c.email,
    FIRSTNAME: c.firstName,
    LASTNAME: c.lastName,
    FULLNAME: [c.firstName, c.lastName].filter(Boolean).join(' '),
    COMPANY: c.company,
    INDUSTRY: c.industry,
    PHONE: c.phone,
    WEBSITE: c.website,
    CITY: c.city,
    COUNTRY: c.country,
    ...extra,
  });
  return vars;
}

export const STANDARD_VARIABLES = [
  'FIRSTNAME', 'LASTNAME', 'FULLNAME', 'EMAIL', 'COMPANY',
  'INDUSTRY', 'PHONE', 'WEBSITE', 'CITY', 'COUNTRY', 'UNSUBSCRIBE_URL',
];
