import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Mail, PenSquare, Send, Upload, UserPlus, Users } from 'lucide-react';
import { useApi } from '@/lib/api';
import type { BrevoStatus, Stats } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge, statusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { SetupBanner } from '@/components/SetupBanner';
import { SetupChecklist } from '@/components/SetupChecklist';
import { displayName, formatDate, formatNumber, initials } from '@/lib/utils';

const CARDS = [
  { key: 'emailsSent', label: 'Emails Sent', icon: Mail, format: formatNumber },
  { key: 'campaigns', label: 'Campaigns', icon: Send, format: formatNumber },
  { key: 'contacts', label: 'Contacts', icon: Users, format: formatNumber },
  { key: 'successRate', label: 'Success Rate', icon: CheckCircle2, format: (n: number) => `${n}%` },
] as const;

export default function Dashboard() {
  const { data, loading } = useApi<Stats>('/stats');
  const { data: status } = useApi<BrevoStatus>('/brevo/status');

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your local TriSparc sending workspace."
        actions={
          <Link to="/compose">
            <Button variant="brand">
              <PenSquare /> New campaign
            </Button>
          </Link>
        }
      />

      <div className="space-y-5 p-7">
        <SetupBanner status={status} />
        <SetupChecklist stats={data} status={status} />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CARDS.map(({ key, label, icon: Icon, format }) => (
            <Card key={key} className="p-5">
              <div className="flex items-start justify-between">
                <span className="text-[12px] font-medium text-muted">{label}</span>
                <Icon className="size-4 text-muted/60" />
              </div>
              {loading || !data ? (
                <Skeleton className="mt-3 h-8 w-24" />
              ) : (
                <div className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-ink">
                  {format(data[key] as number)}
                </div>
              )}
              <div className="mt-2 text-[12px] text-muted">
                {key === 'emailsSent' && data ? `${formatNumber(data.emailsFailed)} failed` : null}
                {key === 'contacts' && data ? `${formatNumber(data.subscribed)} subscribed` : null}
                {key === 'campaigns' && data ? `${formatNumber(data.templates)} templates` : null}
                {key === 'successRate' ? 'Across all campaign sends' : null}
              </div>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader title="Quick actions" description="The things you do most, one click away." />
          <CardBody className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Quick to="/compose" icon={<PenSquare />} title="New campaign" hint="Write and send" />
            <Quick to="/contacts?new=1" icon={<UserPlus />} title="Add contact" hint="One at a time" />
            <Quick to="/contacts?import=1" icon={<Upload />} title="Import CSV" hint="Bulk leads" />
            <Quick to="/templates" icon={<FileText />} title="Templates" hint="Reuse content" />
          </CardBody>
        </Card>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader
              title="Recent campaigns"
              action={
                <Link to="/campaigns" className="text-[12px] font-medium text-brand hover:underline">
                  View all
                </Link>
              }
            />
            {loading ? (
              <CardBody className="space-y-3">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
              </CardBody>
            ) : data?.recentCampaigns.length ? (
              <ul className="divide-y divide-line/70">
                {data.recentCampaigns.map((c) => (
                  <li key={c.id}>
                    <Link to={`/campaigns/${c.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-canvas/70">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium text-ink">{c.name}</div>
                        <div className="truncate text-[12px] text-muted">{c.subject || 'No subject yet'}</div>
                      </div>
                      <span className="text-[12px] tabular-nums text-muted">{formatNumber(c.recipientCount)}</span>
                      <Badge tone={statusTone(c.status)}>{c.status}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={<Send />}
                title="No campaigns yet"
                description="Compose your first email and send it to a list."
                action={<Link to="/compose"><Button variant="brand" size="sm"><PenSquare /> Compose</Button></Link>}
              />
            )}
          </Card>

          <Card>
            <CardHeader
              title="Recent contacts"
              action={
                <Link to="/contacts" className="text-[12px] font-medium text-brand hover:underline">
                  View all
                </Link>
              }
            />
            {loading ? (
              <CardBody className="space-y-3">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
              </CardBody>
            ) : data?.recentContacts.length ? (
              <ul className="divide-y divide-line/70">
                {data.recentContacts.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink/[0.06] text-[11px] font-semibold text-ink/70">
                      {initials(c.firstName, c.lastName, c.email)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium text-ink">{displayName(c)}</div>
                      <div className="truncate text-[12px] text-muted">{c.email}</div>
                    </div>
                    <span className="shrink-0 text-[12px] text-muted">{formatDate(c.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={<Users />}
                title="No contacts yet"
                description="Import a CSV of leads to get started."
                action={<Link to="/contacts?import=1"><Button variant="brand" size="sm"><Upload /> Import CSV</Button></Link>}
              />
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

const Quick = ({ to, icon, title, hint }: { to: string; icon: React.ReactNode; title: string; hint: string }) => (
  <Link
    to={to}
    className="focus-ring group flex items-center gap-3 rounded-lg border border-line px-3.5 py-3 transition hover:border-ink/20 hover:bg-canvas/60"
  >
    <span className="flex size-8 items-center justify-center rounded-lg bg-ink/[0.05] text-ink/70 transition group-hover:bg-ink group-hover:text-white [&_svg]:size-4">
      {icon}
    </span>
    <span className="min-w-0">
      <span className="block truncate text-[13px] font-medium text-ink">{title}</span>
      <span className="block truncate text-[12px] text-muted">{hint}</span>
    </span>
  </Link>
);
