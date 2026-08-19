import { brevo } from './client.js';

/**
 * Optional Brevo-side contact sync. The local SQLite database is the source of
 * truth for this tool; these helpers exist so a list can be mirrored into Brevo
 * when you want to use their UI as well.
 */

export type BrevoContact = {
  id: number;
  email: string;
  attributes: Record<string, unknown>;
  emailBlacklisted: boolean;
  listIds: number[];
};

export const getContact = (email: string) =>
  brevo<BrevoContact>(`/contacts/${encodeURIComponent(email)}`);

export const upsertContact = (payload: {
  email: string;
  attributes?: Record<string, unknown>;
  listIds?: number[];
  updateEnabled?: boolean;
}) => brevo<{ id?: number }>('/contacts', { method: 'POST', body: { updateEnabled: true, ...payload } });

export const listBrevoLists = () =>
  brevo<{ lists: { id: number; name: string; totalSubscribers: number }[] }>('/contacts/lists', {
    query: { limit: 50 },
  });

/** Bulk import — Brevo processes this asynchronously and returns a processId. */
export const importContacts = (payload: {
  jsonBody: { email: string; attributes?: Record<string, unknown> }[];
  listIds?: number[];
  updateExistingContacts?: boolean;
  emptyContactsAttributes?: boolean;
}) =>
  brevo<{ processId: number }>('/contacts/import', {
    method: 'POST',
    body: { updateExistingContacts: true, ...payload },
  });

export const blacklistContact = (email: string) =>
  brevo<void>(`/contacts/${encodeURIComponent(email)}`, {
    method: 'PUT',
    body: { emailBlacklisted: true },
  });
