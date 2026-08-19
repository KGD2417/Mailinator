import { useState } from 'react';
import { CheckCircle2, KeyRound, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useApi } from '@/lib/api';
import type { BrevoStatus } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/misc';
import { SetupBanner } from '@/components/SetupBanner';

export default function Settings() {
  const { data, loading, refetch } = useApi<BrevoStatus>('/brevo/status');
  const [testing, setTesting] = useState(false);

  const test = async () => {
    setTesting(true);
    await refetch();
    setTesting(false);
    // refetch() has already replaced `data` by the time this toast fires on the next render.
    toast.message('Connection re-checked');
  };

  return (
    <>
      <PageHeader title="Settings" description="Backend configuration, read from your local .env file." />

      <div className="max-w-3xl space-y-4 p-7">
        <SetupBanner status={data} />

        <Card>
          <CardHeader
            title="Brevo connection"
            description="Configured in the backend only — the API key never reaches this page."
            action={
              <Button variant="outline" size="sm" loading={testing} onClick={() => void test()}>
                <RefreshCw /> Test connection
              </Button>
            }
          />
          <CardBody className="space-y-4">
            {loading ? (
              <Skeleton className="h-20 w-full" />
            ) : (
              <>
                <div className="flex items-center gap-3 rounded-lg border border-line px-4 py-3">
                  {data?.connected ? (
                    <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="size-5 shrink-0 text-red-500" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-ink">
                      Brevo API {data?.connected ? 'Connected' : 'Not connected'}
                    </div>
                    <div className="truncate text-[12px] text-muted">
                      {data?.connected
                        ? `Authenticated as ${data.account?.email ?? 'your Brevo account'}`
                        : data?.error ?? 'Checking…'}
                    </div>
                  </div>
                  {data?.connected && <Badge tone="green">Live</Badge>}
                </div>

                <Row label="Sender">
                  <span className="font-medium text-ink">{data?.sender.name}</span>{' '}
                  <span className="text-muted">&lt;{data?.sender.email}&gt;</span>
                  {data?.senderVerified && <Badge tone="green" className="ml-2">Verified sender</Badge>}
                </Row>
                <Row label="Reply-To">
                  {data?.replyTo && data.replyTo.toLowerCase() === data.sender.email.toLowerCase() ? (
                    <span className="text-amber-700">
                      {data.replyTo} — same as the From address. If that inbox does not exist, replies
                      will bounce. Point BREVO_REPLY_TO at a mailbox you actually read.
                    </span>
                  ) : data?.replyTo ? (
                    <span className="text-ink">{data.replyTo}</span>
                  ) : (
                    <span className="text-amber-700">
                      Not set — add BREVO_REPLY_TO to .env so replies reach a real inbox.
                    </span>
                  )}
                </Row>
                <Row label="Domain">
                  <span className="text-ink">{data?.domain?.name}</span>
                  {data?.domain?.authenticated ? (
                    <Badge tone="green" className="ml-2">Authenticated</Badge>
                  ) : (
                    <Badge tone="amber" className="ml-2">Not authenticated in Brevo</Badge>
                  )}
                </Row>
                <Row label="API key">
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <KeyRound className="size-3.5" />
                    {data?.configured ? 'Stored in backend .env — never displayed' : 'Missing from .env'}
                  </span>
                </Row>
              </>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="How sending works here" />
          <CardBody className="space-y-3 text-[13px] leading-relaxed text-muted">
            <p>
              <strong className="text-ink">From</strong> stays on your authenticated domain
              ({data?.sender.email ?? 'contact@trisparc.co'}), which does not need a mailbox.
              <strong className="text-ink"> Reply-To</strong> routes every reply to your real inbox.
            </p>
            <p>
              Bulk campaigns use Brevo&apos;s <code className="rounded bg-ink/5 px-1 py-0.5 text-[12px]">messageVersions</code>{' '}
              batching — up to 200 personalized emails per API request instead of one request each.
            </p>
            <p>
              Contacts marked unsubscribed are skipped at send time, and every marketing email carries an
              unsubscribe link that works against your local database.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Local data" />
          <CardBody className="space-y-2 text-[13px] text-muted">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 shrink-0 text-emerald-600" />
              Everything lives in <code className="rounded bg-ink/5 px-1 py-0.5 text-[12px]">./data/trisparc-mail.db</code> on this machine.
            </div>
            <p>Back it up by copying that file. Nothing is uploaded anywhere except the emails you explicitly send.</p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-[13px]">
    <span className="w-24 shrink-0 text-muted">{label}</span>
    <span className="min-w-0 flex-1">{children}</span>
  </div>
);
