import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { Campaign, Progress as ProgressType } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge, statusTone } from '@/components/ui/badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { EmptyState, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { formatDateTime, formatNumber } from '@/lib/utils';

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: campaign, loading, refetch } = useApi<Campaign>(id ? `/campaigns/${id}` : null);
  const [progress, setProgress] = useState<ProgressType | null>(null);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<'content' | 'recipients'>('recipients');

  // Poll only while the send is in flight, then refresh the full record once.
  useEffect(() => {
    if (!id) return;
    let stop = false;
    const tick = async () => {
      try {
        const p = await api.get<ProgressType>(`/campaigns/${id}/progress`);
        if (stop) return;
        setProgress(p);
        if (p.status === 'SENDING') setTimeout(tick, 1200);
        else void refetch();
      } catch {
        /* transient — the next mount will retry */
      }
    };
    void tick();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, campaign?.status === 'SENDING']);

  const send = async () => {
    if (!id || sending) return;
    setSending(true);
    try {
      await api.post(`/campaigns/${id}/send`);
      toast.success('Sending started');
      setProgress((p) => (p ? { ...p, status: 'SENDING' } : p));
      void refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Send failed');
    } finally {
      setSending(false);
    }
  };

  const duplicate = async () => {
    const c = await api.post<Campaign>(`/campaigns/${id}/duplicate`);
    toast.success('Duplicated as a new draft');
    window.location.href = `/compose?campaign=${c.id}`;
  };

  if (loading || !campaign) {
    return (
      <div className="space-y-4 p-7">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const total = progress?.total ?? campaign.recipientCount ?? 0;
  const done = (progress?.sent ?? campaign.sentCount) + (progress?.failed ?? campaign.failedCount);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const isSending = (progress?.status ?? campaign.status) === 'SENDING';

  return (
    <>
      <PageHeader
        title={campaign.name}
        description={campaign.subject || 'No subject'}
        actions={
          <>
            <Link to="/campaigns"><Button variant="ghost"><ArrowLeft /> All campaigns</Button></Link>
            <Button variant="outline" onClick={() => void duplicate()}><Copy /> Duplicate</Button>
            {(campaign.status === 'DRAFT' || campaign.status === 'FAILED') && (
              <Button variant="brand" loading={sending} onClick={() => void send()}>
                <Send /> {campaign.status === 'FAILED' ? 'Retry send' : 'Send campaign'}
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-4 p-7">
        {isSending && (
          <Card className="border-brand/30 bg-brand-soft/40 p-5">
            <div className="mb-3 flex items-center gap-2">
              <Loader2 className="size-4 animate-spin text-brand" />
              <span className="text-[13px] font-medium text-ink">Sending campaign…</span>
              <span className="ml-auto text-[13px] font-semibold tabular-nums text-ink">{pct}%</span>
            </div>
            <Progress value={pct} />
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-muted">
              <span><strong className="text-ink tabular-nums">{formatNumber(done)}</strong> / {formatNumber(total)}</span>
              <span>Successful <strong className="text-emerald-700 tabular-nums">{formatNumber(progress?.sent ?? 0)}</strong></span>
              <span>Failed <strong className="text-red-600 tabular-nums">{formatNumber(progress?.failed ?? 0)}</strong></span>
              <span>Remaining <strong className="text-ink tabular-nums">{formatNumber(progress?.remaining ?? 0)}</strong></span>
            </div>
          </Card>
        )}

        {campaign.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
            {campaign.error}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card className="overflow-hidden">
            <div className="flex gap-1 border-b border-line px-3 py-2">
              {(['recipients', 'content'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`focus-ring rounded-md px-2.5 py-1 text-[12px] font-medium capitalize transition ${
                    tab === t ? 'bg-ink/[0.06] text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {tab === 'content' ? (
              <div className="bg-[oklch(0.94_0.004_260)] p-4">
                <iframe
                  title="Campaign content"
                  sandbox=""
                  srcDoc={campaign.htmlContent}
                  className="h-[560px] w-full rounded-lg border-0 bg-white"
                />
              </div>
            ) : campaign.recipients?.length ? (
              <div className="max-h-[560px] overflow-y-auto">
                <Table>
                  <thead className="sticky top-0 bg-surface">
                    <tr>
                      <Th>Email</Th>
                      <Th>Company</Th>
                      <Th>Status</Th>
                      <Th>Sent</Th>
                      <Th>Detail</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaign.recipients.map((r) => (
                      <Tr key={r.id}>
                        <Td className="max-w-[220px] truncate">{r.email}</Td>
                        <Td className="max-w-[150px] truncate text-muted">{r.contact?.company || '—'}</Td>
                        <Td><Badge tone={statusTone(r.status)}>{r.status}</Badge></Td>
                        <Td className="whitespace-nowrap text-muted">{formatDateTime(r.sentAt)}</Td>
                        <Td className="max-w-[220px] truncate text-[12px] text-muted" title={r.error ?? r.messageId ?? ''}>
                          {r.error ? <span className="text-red-600">{r.error}</span> : r.messageId ?? '—'}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : (
              <EmptyState title="No recipients" description="Edit this campaign and pick a list or tag." />
            )}
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader title="Results" />
              <CardBody className="grid grid-cols-2 gap-4">
                <Stat label="Recipients" value={formatNumber(total)} />
                <Stat label="Sent" value={formatNumber(progress?.sent ?? campaign.sentCount)} />
                <Stat label="Failed" value={formatNumber(progress?.failed ?? campaign.failedCount)} />
                <Stat
                  label="Success rate"
                  value={`${
                    campaign.sentCount + campaign.failedCount
                      ? Math.round((campaign.sentCount / (campaign.sentCount + campaign.failedCount)) * 100)
                      : 0
                  }%`}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Campaign information" />
              <CardBody className="space-y-2.5 text-[13px]">
                <Info label="Status"><Badge tone={statusTone(campaign.status)}>{campaign.status}</Badge></Info>
                <Info label="From">{campaign.fromName} &lt;{campaign.fromEmail}&gt;</Info>
                <Info label="Reply-To">{campaign.replyTo || <span className="text-amber-700">not set</span>}</Info>
                <Info label="Subject">{campaign.subject || '—'}</Info>
                <Info label="Preview">{campaign.previewText || '—'}</Info>
                <Info label="Created">{formatDateTime(campaign.createdAt)}</Info>
                <Info label="Sent">{formatDateTime(campaign.sentAt)}</Info>
              </CardBody>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}

const Info = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex gap-3">
    <span className="w-20 shrink-0 text-muted">{label}</span>
    <span className="min-w-0 flex-1 break-words text-ink">{children}</span>
  </div>
);
