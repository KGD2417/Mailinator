import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import type { BrevoStatus, Stats } from '@/lib/types';
import { Card, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/**
 * The order of operations, driven by real state. Disappears once every step is
 * done so it does not become permanent furniture.
 */
export function SetupChecklist({ stats, status }: { stats?: Stats | null; status?: BrevoStatus | null }) {
  if (!stats || !status) return null;

  const steps = [
    {
      done: status.connected,
      title: 'Connect Brevo',
      hint: status.connected ? 'API reachable' : 'Fix the connection before sending anything',
      to: '/settings',
      cta: 'Settings',
    },
    {
      done: Boolean(status.replyTo),
      title: 'Set a Reply-To address',
      hint: status.replyTo
        ? `Replies go to ${status.replyTo}`
        : 'Without this, replies bounce — your From address has no mailbox',
      to: '/settings',
      cta: 'Settings',
    },
    {
      done: stats.contacts > 0,
      title: 'Import your contacts',
      hint: stats.contacts ? `${stats.contacts} in the database` : 'Upload a CSV of leads',
      to: '/contacts?import=1',
      cta: 'Import CSV',
    },
    {
      done: stats.lists > 0,
      title: 'Group them into a list',
      hint: stats.lists ? `${stats.lists} lists` : 'A campaign sends to a list, so you need at least one',
      to: '/lists',
      cta: 'Lists',
    },
    {
      done: stats.campaigns > 0,
      title: 'Write and send a campaign',
      hint: stats.campaigns ? `${stats.campaigns} created` : 'Compose, preview as a real contact, test, then send',
      to: '/compose',
      cta: 'Compose',
    },
  ];

  const remaining = steps.filter((s) => !s.done).length;
  if (remaining === 0) return null;

  return (
    <Card>
      <CardHeader
        title="Getting started"
        description={`${steps.length - remaining} of ${steps.length} done — work down this list in order.`}
      />
      <ol className="divide-y divide-line/70">
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-center gap-3 px-5 py-3">
            <span
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                s.done ? 'bg-emerald-100 text-emerald-700' : 'bg-ink/[0.07] text-muted',
              )}
            >
              {s.done ? <Check className="size-3" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className={cn('text-[13px] font-medium', s.done ? 'text-muted line-through' : 'text-ink')}>
                {s.title}
              </div>
              <div className="truncate text-[12px] text-muted">{s.hint}</div>
            </div>
            {!s.done && (
              <Link
                to={s.to}
                className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-brand transition hover:bg-brand-soft"
              >
                {s.cta} <ArrowRight className="size-3" />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
