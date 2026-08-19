import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const formatDate = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export const formatNumber = (n?: number | null) => (n ?? 0).toLocaleString();

export const initials = (first?: string | null, last?: string | null, email?: string) =>
  ((first?.[0] ?? '') + (last?.[0] ?? '')).toUpperCase() || (email?.[0] ?? '?').toUpperCase();

export const displayName = (c: { firstName?: string | null; lastName?: string | null; email: string }) =>
  [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email.split('@')[0];
