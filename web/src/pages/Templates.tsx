import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, FileText, PenSquare, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { BrevoStatus, Template } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { Composer, emptyDraft, type Draft } from '@/components/Composer';
import { formatDate } from '@/lib/utils';

export default function Templates() {
  const { data, loading, refetch } = useApi<Template[]>('/templates');
  const { data: status } = useApi<BrevoStatus>('/brevo/status');
  const [editing, setEditing] = useState<Template | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [saving, setSaving] = useState(false);

  const openEditor = (t: Template | null) => {
    setEditing(t);
    setName(t?.name ?? '');
    setDescription(t?.description ?? '');
    setDraft(
      t
        ? { subject: t.subject, previewText: t.previewText ?? '', htmlContent: t.htmlContent, textContent: t.textContent ?? '', blocks: null, mode: 'html' }
        : emptyDraft(),
    );
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        description,
        subject: draft.subject,
        previewText: draft.previewText,
        htmlContent: draft.htmlContent,
        textContent: draft.textContent,
      };
      if (editing) await api.patch(`/templates/${editing.id}`, body);
      else await api.post('/templates', body);
      toast.success(editing ? 'Template updated' : 'Template created');
      setOpen(false);
      void refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save template');
    } finally {
      setSaving(false);
    }
  };

  const duplicate = async (t: Template) => {
    await api.post(`/templates/${t.id}/duplicate`);
    toast.success('Template duplicated');
    void refetch();
  };

  const remove = async (t: Template) => {
    if (!confirm(`Delete template "${t.name}"?`)) return;
    await api.del(`/templates/${t.id}`);
    toast.success('Template deleted');
    void refetch();
  };

  return (
    <>
      <PageHeader
        title="Templates"
        description="Reusable email content. Personalization tokens work here too."
        actions={<Button variant="brand" onClick={() => openEditor(null)}><Plus /> New template</Button>}
      />

      <div className="p-7">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
          </div>
        ) : data?.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((t) => (
              <Card key={t.id} className="group flex flex-col p-4">
                <div className="flex items-start gap-2">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.05] text-muted">
                    <FileText className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[13px] font-semibold text-ink">{t.name}</h3>
                    <p className="truncate text-[12px] text-muted">{t.description || 'No description'}</p>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-[13px] text-ink/80">{t.subject || 'No subject'}</p>
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                  <span className="text-[11px] text-muted">Updated {formatDate(t.updatedAt)}</span>
                  <div className="flex gap-0.5">
                    <Link to={`/compose?template=${t.id}`}>
                      <Button variant="ghost" size="sm">Use</Button>
                    </Link>
                    <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => openEditor(t)}><PenSquare /></Button>
                    <Button variant="ghost" size="icon" aria-label="Duplicate" onClick={() => void duplicate(t)}><Copy /></Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" className="hover:text-red-600" onClick={() => void remove(t)}><Trash2 /></Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={<FileText />}
              title="No templates yet"
              description="Save your best outreach email once and reuse it for every campaign."
              action={<Button variant="brand" size="sm" onClick={() => openEditor(null)}><Plus /> New template</Button>}
            />
          </Card>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="xl"
        title={editing ? 'Edit template' : 'New template'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="brand" loading={saving} disabled={!name.trim()} onClick={save}>
              {editing ? 'Save changes' : 'Create template'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Template name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Cold outreach — Website" />
            </Field>
            <Field label="Description">
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="First-touch email for new leads" />
            </Field>
          </div>
          <div className="min-h-[520px]">
            <Composer
              draft={draft}
              onChange={setDraft}
              replyTo={status?.replyTo}
              fromName={status?.sender.name}
              fromEmail={status?.sender.email}
            />
          </div>
        </div>
      </Dialog>
    </>
  );
}
