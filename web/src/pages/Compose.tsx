import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Save, Send, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { BrevoStatus, Campaign, List, Tag, Template } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { ChipSelect } from '@/components/ui/chip-select';
import { Badge } from '@/components/ui/badge';
import { Composer, emptyDraft, type Draft } from '@/components/Composer';
import { formatNumber } from '@/lib/utils';

type Audience = { total: number; subscribed: number; excluded: number };

export default function Compose() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const campaignId = params.get('campaign');
  const templateId = params.get('template');

  const [name, setName] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [listIds, setListIds] = useState<string[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [savedId, setSavedId] = useState<string | null>(campaignId);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [audience, setAudience] = useState<Audience>({ total: 0, subscribed: 0, excluded: 0 });

  const { data: lists } = useApi<List[]>('/lists');
  const { data: tags } = useApi<Tag[]>('/tags');
  const { data: templates } = useApi<Template[]>('/templates');
  const { data: status } = useApi<BrevoStatus>('/brevo/status');
  const { data: existing } = useApi<Campaign>(campaignId ? `/campaigns/${campaignId}` : null);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setReplyTo(existing.replyTo ?? '');
    setDraft({
      subject: existing.subject,
      previewText: existing.previewText ?? '',
      htmlContent: existing.htmlContent,
      textContent: existing.textContent ?? '',
      blocks: null,
      mode: 'html',
    });
  }, [existing]);

  useEffect(() => {
    if (!templateId || !templates) return;
    const t = templates.find((x) => x.id === templateId);
    if (!t) return;
    setName((n) => n || t.name);
    setDraft({
      subject: t.subject,
      previewText: t.previewText ?? '',
      htmlContent: t.htmlContent,
      textContent: t.textContent ?? '',
      blocks: null,
      mode: 'html',
    });
  }, [templateId, templates]);

  useEffect(() => {
    if (!listIds.length && !tagIds.length) return setAudience({ total: 0, subscribed: 0, excluded: 0 });
    void api.post<Audience>('/contacts/audience', { listIds, tagIds }).then(setAudience).catch(() => {});
  }, [listIds, tagIds]);

  useEffect(() => {
    if (status?.replyTo && !replyTo) setReplyTo(status.replyTo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const payload = () => ({
    name: name.trim() || 'Untitled campaign',
    subject: draft.subject,
    previewText: draft.previewText,
    htmlContent: draft.htmlContent,
    textContent: draft.textContent,
    replyTo: replyTo || undefined,
    templateId: templateId || undefined,
    listIds,
    tagIds,
  });

  const save = async (): Promise<string | null> => {
    setSaving(true);
    try {
      const body = payload();
      const c = savedId
        ? await api.patch<Campaign>(`/campaigns/${savedId}`, body)
        : await api.post<Campaign>('/campaigns', body);
      setSavedId(c.id);
      toast.success('Draft saved');
      return c.id;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save campaign');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const saveAsTemplate = async () => {
    if (!draft.subject.trim() || !draft.htmlContent.trim()) return toast.error('Add a subject and content first');
    await api.post('/templates', {
      name: name.trim() || 'Untitled template',
      subject: draft.subject,
      previewText: draft.previewText,
      htmlContent: draft.htmlContent,
      textContent: draft.textContent,
    });
    toast.success('Saved to templates');
  };

  const openConfirm = async () => {
    if (!draft.subject.trim()) return toast.error('Add a subject before sending');
    if (!draft.htmlContent.trim()) return toast.error('Add email content before sending');
    if (audience.subscribed === 0) return toast.error('Select at least one list or tag with subscribed contacts');
    const id = await save();
    if (id) setConfirmOpen(true);
  };

  const send = async () => {
    if (!savedId || sending) return;
    setSending(true);
    try {
      await api.post(`/campaigns/${savedId}/send`);
      toast.success('Campaign is sending');
      navigate(`/campaigns/${savedId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Send failed');
      setSending(false);
    }
  };

  const sender = status?.sender ?? { name: 'TriSparc', email: 'contact@trisparc.co' };

  return (
    <>
      <PageHeader
        title={campaignId ? 'Edit campaign' : 'Compose'}
        description="Write it, preview it as a real contact, test it, then send."
        actions={
          <>
            <Button variant="ghost" onClick={() => void saveAsTemplate()}>Save as template</Button>
            <Button variant="outline" loading={saving} onClick={() => void save()}><Save /> Save draft</Button>
            <Button variant="brand" onClick={() => void openConfirm()}><Send /> Send campaign</Button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-7">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div>
            <Step n={1} title="Name it and set who replies" />
            <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Campaign name" className="sm:col-span-2">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="August Website Outreach" />
              </Field>
              <Field label="From" hint="Locked to your authenticated sending domain.">
                <Input readOnly value={`${sender.name} <${sender.email}>`} className="bg-canvas text-muted" />
              </Field>
              <Field label="Reply-To" hint="Where replies actually land — your real inbox.">
                <Input
                  type="email"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                  placeholder="you@example.com"
                />
              </Field>
            </div>
            </Card>
          </div>

          <div>
            <Step n={2} title="Choose who gets it" />
            <Card>
            <CardHeader
              title="Recipients"
              action={<Badge tone={audience.subscribed ? 'green' : 'neutral'}>{formatNumber(audience.subscribed)}</Badge>}
            />
            <CardBody className="space-y-3">
              <Field label="Lists" hint="Click to include. Anyone in any selected list gets the email.">
                <ChipSelect
                  options={(lists ?? []).map((l) => ({ id: l.id, label: l.name, hint: l.contactCount ?? 0 }))}
                  value={listIds}
                  onChange={setListIds}
                  empty="No lists yet — create one on the Lists page."
                />
              </Field>
              <Field label="Tags" hint="Optional. Adds anyone carrying the tag, on top of the lists above.">
                <ChipSelect
                  options={(tags ?? []).map((t) => ({ id: t.id, label: t.name, hint: t.contactCount ?? 0 }))}
                  value={tagIds}
                  onChange={setTagIds}
                  empty="No tags yet."
                />
              </Field>
              <div className="flex items-center gap-2 text-[12px] text-muted">
                <Users className="size-3.5" />
                {formatNumber(audience.subscribed)} subscribed
                {audience.excluded > 0 && ` · ${formatNumber(audience.excluded)} excluded (unsubscribed or bounced)`}
              </div>
            </CardBody>
            </Card>
          </div>
        </div>

        <div>
          <Step n={3} title="Write the email" hint="Preview updates live on the right — pick a real contact to see their data." />
        </div>

        <Composer
          draft={draft}
          onChange={setDraft}
          replyTo={replyTo}
          fromName={sender.name}
          fromEmail={sender.email}
        />
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Send this campaign?"
        description="This sends real email through Brevo. It cannot be undone."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={sending}>Cancel</Button>
            <Button variant="brand" loading={sending} onClick={() => void send()}>
              <Send /> Send campaign
            </Button>
          </>
        }
      >
        <dl className="space-y-2.5 text-[13px]">
          <Row label="Campaign" value={name || 'Untitled campaign'} />
          <Row label="Sender" value={`${sender.name} <${sender.email}>`} />
          <Row label="Reply-To" value={replyTo || 'not set'} warn={!replyTo} />
          <Row label="Recipients" value={formatNumber(audience.subscribed)} strong />
          <Row label="Subject" value={draft.subject} />
        </dl>
        {!replyTo && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            No Reply-To set. Replies will bounce because {sender.email} has no mailbox.
          </div>
        )}
      </Dialog>
    </>
  );
}

/** Numbered section label so the page reads as a sequence, not a wall of fields. */
const Step = ({ n, title, hint }: { n: number; title: string; hint?: string }) => (
  <div className="mb-2 flex items-baseline gap-2">
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-white">
      {n}
    </span>
    <span className="text-[13px] font-semibold text-ink">{title}</span>
    {hint && <span className="text-[12px] text-muted">{hint}</span>}
  </div>
);

const Row = ({ label, value, strong, warn }: { label: string; value: string; strong?: boolean; warn?: boolean }) => (
  <div className="flex gap-3">
    <dt className="w-24 shrink-0 text-muted">{label}</dt>
    <dd className={`min-w-0 flex-1 break-words ${strong ? 'font-semibold text-ink' : warn ? 'text-amber-700' : 'text-ink'}`}>
      {value}
    </dd>
  </div>
);
