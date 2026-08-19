import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useApi } from '@/lib/api';
import type { Campaign, Stats } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Badge, statusTone } from '@/components/ui/badge';
import { EmptyState, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { formatDateTime, formatNumber } from '@/lib/utils';

type CampaignAnalytics = {
  campaign: Campaign;
  local: { recipients: number; sent: number; failed: number; skipped: number; pending: number; successRate: number };
  delivery: Record<string, number> | null;
  deliveryError: string | null;
};

/** Brevo's transactional event names mapped to what a marketer actually reads. */
const EVENT_LABELS: Record<string, string> = {
  delivered: 'Delivered',
  opened: 'Opened',
  uniqueOpened: 'Unique opens',
  clicks: 'Clicked',
  hardBounces: 'Hard bounces',
  softBounces: 'Soft bounces',
  unsubscribed: 'Unsubscribed',
  spam: 'Marked spam',
  blocked: 'Blocked',
  invalid: 'Invalid',
  deferred: 'Deferred',
  requests: 'Requests',
  error: 'Errors',
};

export default function Analytics() {
  const { data: stats } = useApi<Stats>('/stats');
  const { data: campaigns } = useApi<Campaign[]>('/campaigns');
  const [selected, setSelected] = useState('');

  const id = selected || campaigns?.find((c) => c.status === 'COMPLETED')?.id || campaigns?.[0]?.id || '';
  const { data, loading } = useApi<CampaignAnalytics>(id ? `/analytics/campaigns/${id}` : null, [id]);

  return (
    <>
      <PageHeader title="Analytics" description="Sending results from your local record, plus Brevo delivery events." />

      <div className="space-y-4 p-7">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="p-5"><Stat label="Emails sent" value={formatNumber(stats?.emailsSent)} /></Card>
          <Card className="p-5"><Stat label="Failed" value={formatNumber(stats?.emailsFailed)} /></Card>
          <Card className="p-5"><Stat label="Campaigns" value={formatNumber(stats?.campaigns)} /></Card>
          <Card className="p-5"><Stat label="Success rate" value={`${stats?.successRate ?? 0}%`} /></Card>
        </div>

        {!campaigns?.length ? (
          <Card>
            <EmptyState icon={<BarChart3 />} title="Nothing to analyse yet" description="Send a campaign and its results will appear here." />
          </Card>
        ) : (
          <Card>
            <CardHeader
              title="Campaign breakdown"
              action={
                <Select className="w-64" value={id} onChange={(e) => setSelected(e.target.value)}>
                  {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              }
            />
            {loading || !data ? (
              <CardBody className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</CardBody>
            ) : (
              <CardBody className="space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone={statusTone(data.campaign.status)}>{data.campaign.status}</Badge>
                  <span className="text-[13px] text-muted">{data.campaign.subject || 'No subject'}</span>
                  <span className="ml-auto text-[12px] text-muted">Sent {formatDateTime(data.campaign.sentAt)}</span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                  <Stat label="Recipients" value={formatNumber(data.local.recipients)} />
                  <Stat label="Sent" value={formatNumber(data.local.sent)} />
                  <Stat label="Failed" value={formatNumber(data.local.failed)} />
                  <Stat label="Skipped" value={formatNumber(data.local.skipped)} hint="Unsubscribed at send time" />
                  <Stat label="Success rate" value={`${data.local.successRate}%`} />
                </div>

                <Progress value={data.local.successRate} />

                <div>
                  <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                    Brevo delivery events
                  </h4>
                  {data.delivery && Object.keys(data.delivery).length ? (
                    <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-4">
                      {Object.entries(data.delivery).map(([event, count]) => (
                        <div key={event} className="rounded-lg border border-line px-3 py-2.5">
                          <div className="text-[11px] font-medium uppercase tracking-wide text-muted">
                            {EVENT_LABELS[event] ?? event}
                          </div>
                          <div className="mt-0.5 text-xl font-semibold tabular-nums text-ink">{formatNumber(count)}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[13px] text-muted">
                      {data.deliveryError
                        ? data.deliveryError
                        : data.local.sent === 0
                          ? 'Nothing sent yet.'
                          : 'No events reported by Brevo yet — they usually appear within a few minutes of sending.'}
                    </p>
                  )}
                </div>
              </CardBody>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
