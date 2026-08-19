import { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, LayoutTemplate, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { Contact, PreviewResult } from '@/lib/types';
import { cn, displayName } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { EmailPreview } from '@/components/EmailPreview';
import { BlockEditor } from '@/components/BlockEditor';
import { blocksToHtml, STARTER_BLOCKS, type Block } from '@/components/blocks';

export type Draft = {
  subject: string;
  previewText: string;
  htmlContent: string;
  textContent: string;
  blocks: Block[] | null;
  mode: 'visual' | 'html';
};

export const emptyDraft = (): Draft => ({
  subject: '',
  previewText: '',
  htmlContent: '',
  textContent: '',
  blocks: null,
  mode: 'html',
});

export const draftFromHtml = (subject: string, html: string, previewText = ''): Draft => ({
  subject,
  previewText,
  htmlContent: html,
  textContent: '',
  blocks: null,
  mode: 'html',
});

const TOKENS = ['FIRSTNAME', 'LASTNAME', 'COMPANY', 'INDUSTRY', 'CITY', 'COUNTRY', 'WEBSITE', 'EMAIL'];

export function Composer({
  draft,
  onChange,
  replyTo,
  fromName,
  fromEmail,
  footer,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  replyTo?: string | null;
  fromName?: string;
  fromEmail?: string;
  /** Page-specific action bar rendered under the editor column. */
  footer?: React.ReactNode;
}) {
  const [previewContactId, setPreviewContactId] = useState('');
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const subjectRef = useRef<HTMLInputElement>(null);

  const { data: contactPage } = useApi<{ contacts: Contact[] }>('/contacts?pageSize=200&status=SUBSCRIBED');
  const contacts = contactPage?.contacts ?? [];

  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });

  // Visual mode is the source of truth for HTML while it is active.
  const html = useMemo(
    () => (draft.mode === 'visual' && draft.blocks ? blocksToHtml(draft.blocks) : draft.htmlContent),
    [draft.mode, draft.blocks, draft.htmlContent],
  );

  useEffect(() => {
    if (draft.mode === 'visual' && draft.blocks && html !== draft.htmlContent) {
      onChange({ ...draft, htmlContent: html });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html]);

  // Debounced server-side render so the preview matches the send path exactly.
  useEffect(() => {
    setPreviewing(true);
    const t = setTimeout(async () => {
      try {
        setPreview(
          await api.post<PreviewResult>('/email/preview', {
            subject: draft.subject,
            previewText: draft.previewText,
            htmlContent: html,
            textContent: draft.textContent,
            contactId: previewContactId || undefined,
            fromName,
            fromEmail,
            replyTo: replyTo || undefined,
          }),
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Preview failed');
      } finally {
        setPreviewing(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [draft.subject, draft.previewText, draft.textContent, html, previewContactId, fromName, fromEmail, replyTo]);

  const insertToken = (token: string) => {
    const el = subjectRef.current;
    if (el && document.activeElement === el) {
      const start = el.selectionStart ?? draft.subject.length;
      set({ subject: draft.subject.slice(0, start) + `{{${token}}}` + draft.subject.slice(el.selectionEnd ?? start) });
      return;
    }
    void navigator.clipboard?.writeText(`{{${token}}}`);
    toast.success(`{{${token}}} copied — paste it into any field`);
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="card space-y-3 p-4">
          <Field label="Subject" hint='Personalization works here too, e.g. Let&apos;s build something for {{COMPANY}}'>
            <Input
              ref={subjectRef}
              value={draft.subject}
              onChange={(e) => set({ subject: e.target.value })}
              placeholder="Let's build something great for {{COMPANY}}"
            />
          </Field>
          <Field label="Preview text" hint="The grey line inboxes show next to the subject.">
            <Input
              value={draft.previewText}
              onChange={(e) => set({ previewText: e.target.value })}
              placeholder="A modern website, built for {{INDUSTRY}}"
            />
          </Field>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="mr-1 inline-flex items-center gap-1 text-[12px] text-muted">
              <Sparkles className="size-3.5" />
              Click to insert into the subject, or copy for the body:
            </span>
            {TOKENS.map((t) => (
              <button
                key={t}
                onClick={() => insertToken(t)}
                className="focus-ring rounded-md bg-ink/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-ink/70 transition hover:bg-ink/10 hover:text-ink"
              >
                {`{{${t}}}`}
              </button>
            ))}
          </div>
        </div>

        <div className="card flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <div className="flex rounded-lg bg-ink/[0.05] p-0.5">
              <ModeTab
                active={draft.mode === 'visual'}
                icon={<LayoutTemplate className="size-3.5" />}
                label="Visual"
                onClick={() => {
                  // Visual mode regenerates HTML from blocks, so entering it with
                  // hand-written HTML would silently discard that HTML.
                  if (!draft.blocks && draft.htmlContent.trim() &&
                      !confirm('Visual mode rebuilds the email from blocks and will replace your current HTML. Continue?')) {
                    return;
                  }
                  set({ mode: 'visual', blocks: draft.blocks ?? STARTER_BLOCKS() });
                }}
              />
              <ModeTab
                active={draft.mode === 'html'}
                icon={<Code2 className="size-3.5" />}
                label="HTML"
                onClick={() => set({ mode: 'html', htmlContent: html })}
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => setTestOpen(true)}>
              <Send /> Send test
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {draft.mode === 'visual' ? (
              <BlockEditor blocks={draft.blocks ?? []} onChange={(blocks) => set({ blocks })} />
            ) : (
              <div className="space-y-3">
                <Textarea
                  value={draft.htmlContent}
                  onChange={(e) => set({ htmlContent: e.target.value, blocks: null })}
                  spellCheck={false}
                  rows={18}
                  className="font-mono text-[12px] leading-relaxed"
                  placeholder="<h1>Hi {{FIRSTNAME | default: &quot;there&quot;}},</h1>"
                />
                <Field
                  label="Plain-text fallback"
                  hint="Leave empty and we generate it from the HTML automatically."
                >
                  <Textarea
                    value={draft.textContent}
                    onChange={(e) => set({ textContent: e.target.value })}
                    rows={4}
                    className="font-mono text-[12px]"
                  />
                </Field>
              </div>
            )}
          </div>

          {footer && <div className="border-t border-line px-3 py-2.5">{footer}</div>}
        </div>
      </div>

      <div className="card flex min-h-[560px] min-w-0 flex-col overflow-hidden">
        <div className="border-b border-line px-4 py-2">
          <Select value={previewContactId} onChange={(e) => setPreviewContactId(e.target.value)}>
            <option value="">Preview with sample data</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {displayName(c)} {c.company ? `— ${c.company}` : ''}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-h-0 flex-1">
          <EmailPreview preview={preview} loading={previewing && !preview} />
        </div>
      </div>

      <TestEmailDialog
        open={testOpen}
        onClose={() => setTestOpen(false)}
        payload={{
          subject: draft.subject,
          previewText: draft.previewText,
          htmlContent: html,
          textContent: draft.textContent,
          contactId: previewContactId || undefined,
          fromName,
          fromEmail,
          replyTo: replyTo || undefined,
        }}
      />
    </div>
  );
}

const ModeTab = ({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className={cn(
      'focus-ring flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition',
      active ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
    )}
  >
    {icon}
    {label}
  </button>
);

/** Sends to exactly one address — never the campaign audience. */
export function TestEmailDialog({
  open,
  onClose,
  payload,
}: {
  open: boolean;
  onClose: () => void;
  payload: Record<string, unknown>;
}) {
  const [to, setTo] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    try {
      const r = await api.post<{ sentTo: string }>('/email/test', { ...payload, to });
      toast.success(`Test email sent to ${r.sentTo}`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Test send failed');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Send a test email"
      description="Goes to this one address only. Your campaign recipients are not touched."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" loading={sending} disabled={!to.trim()} onClick={send}>
            <Send /> Send test
          </Button>
        </>
      }
    >
      <Field label="Send to" hint="Subject is prefixed with [TEST] so it is obvious in your inbox.">
        <Input
          type="email"
          autoFocus
          value={to}
          onChange={(e) => setTo(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && to.trim() && void send()}
          placeholder="you@example.com"
        />
      </Field>
    </Dialog>
  );
}
