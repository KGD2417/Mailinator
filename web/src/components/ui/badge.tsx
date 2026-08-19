import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  neutral: 'bg-ink/5 text-ink/70 ring-ink/10',
  brand: 'bg-brand-soft text-brand ring-brand/20',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/20',
} as const;

export type Tone = keyof typeof TONES;

export const Badge = ({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-4 ring-1 ring-inset',
      TONES[tone],
      className,
    )}
  >
    {children}
  </span>
);

export const statusTone = (status: string): Tone =>
  ({
    SUBSCRIBED: 'green', COMPLETED: 'green', SENT: 'green',
    SENDING: 'blue', PENDING: 'neutral', DRAFT: 'neutral', SKIPPED: 'amber',
    UNSUBSCRIBED: 'amber', BOUNCED: 'red', FAILED: 'red',
  }[status] ?? 'neutral') as Tone;

/** Deterministic tone per tag colour name, so tags stay visually stable. */
export const tagTone = (color: string): Tone =>
  ({ red: 'red', amber: 'amber', orange: 'amber', rose: 'red', sky: 'blue', indigo: 'violet', violet: 'violet', pink: 'violet', emerald: 'green' }[color] ??
    'neutral') as Tone;
