import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ListTree, Pencil, Plus, Tag as TagIcon, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { List, Tag } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { Badge, tagTone } from '@/components/ui/badge';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { formatNumber } from '@/lib/utils';

export default function Lists() {
  const { data: lists, loading, refetch } = useApi<List[]>('/lists');
  const { data: tags, refetch: refetchTags } = useApi<Tag[]>('/tags');
  const [editing, setEditing] = useState<List | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [newTag, setNewTag] = useState('');

  const openDialog = (list: List | null) => {
    setEditing(list);
    setName(list?.name ?? '');
    setDescription(list?.description ?? '');
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      if (editing) await api.patch(`/lists/${editing.id}`, { name, description });
      else await api.post('/lists', { name, description });
      toast.success(editing ? 'List renamed' : 'List created');
      setOpen(false);
      void refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save list');
    } finally {
      setSaving(false);
    }
  };

  const removeList = async (l: List) => {
    if (!confirm(`Delete "${l.name}"? Contacts stay, only the grouping is removed.`)) return;
    await api.del(`/lists/${l.id}`);
    toast.success('List deleted');
    void refetch();
  };

  const addTag = async () => {
    if (!newTag.trim()) return;
    try {
      await api.post('/tags', { name: newTag });
      setNewTag('');
      void refetchTags();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create tag');
    }
  };

  const removeTag = async (t: Tag) => {
    if (!confirm(`Delete tag ${t.name}?`)) return;
    await api.del(`/tags/${t.id}`);
    void refetchTags();
  };

  return (
    <>
      <PageHeader
        title="Lists & tags"
        description="Group contacts for targeting. A campaign can pull from any mix of lists and tags."
        actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus /> New list</Button>}
      />

      <div className="grid gap-4 p-7 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader title="Lists" description={lists ? `${lists.length} lists` : undefined} />
          {loading ? (
            <CardBody className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</CardBody>
          ) : lists?.length ? (
            <ul className="divide-y divide-line/70">
              {lists.map((l) => (
                <li key={l.id} className="group flex items-center gap-3 px-5 py-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.05] text-muted">
                    <ListTree className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-ink">{l.name}</div>
                    <div className="truncate text-[12px] text-muted">{l.description || 'No description'}</div>
                  </div>
                  <Link
                    to={`/contacts?listId=${l.id}`}
                    className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12px] tabular-nums text-muted transition hover:bg-ink/[0.04] hover:text-ink"
                  >
                    <Users className="size-3.5" /> {formatNumber(l.contactCount)}
                  </Link>
                  <div className="flex shrink-0 gap-0.5 opacity-0 transition group-hover:opacity-100">
                    <Button variant="ghost" size="icon" aria-label="Rename" onClick={() => openDialog(l)}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" className="hover:text-red-600" onClick={() => void removeList(l)}><Trash2 /></Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<ListTree />}
              title="No lists yet"
              description="Lists like “Gyms” or “Cold Outreach” make campaign targeting one click."
              action={<Button variant="brand" size="sm" onClick={() => openDialog(null)}><Plus /> New list</Button>}
            />
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title="Tags" description="Cross-cutting labels like HOT_LEAD or GYM." />
          <CardBody className="space-y-3">
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void addTag()}
                placeholder="NEW_TAG"
                className="font-mono text-[12px] uppercase"
              />
              <Button variant="outline" onClick={() => void addTag()} disabled={!newTag.trim()}><Plus /></Button>
            </div>
            {tags?.length ? (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span key={t.id} className="group inline-flex items-center gap-1">
                    <Link to={`/contacts?tagId=${t.id}`}>
                      <Badge tone={tagTone(t.color)} className="cursor-pointer hover:brightness-95">
                        {t.name}
                        <span className="tabular-nums opacity-60">{t.contactCount ?? 0}</span>
                      </Badge>
                    </Link>
                    <button
                      onClick={() => void removeTag(t)}
                      aria-label={`Delete ${t.name}`}
                      className="focus-ring rounded text-muted opacity-0 transition group-hover:opacity-100 hover:text-red-600"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <EmptyState icon={<TagIcon />} title="No tags yet" description="Add one above." className="py-8" />
            )}
          </CardBody>
        </Card>
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Rename list' : 'New list'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="brand" loading={saving} disabled={!name.trim()} onClick={save}>
              {editing ? 'Save' : 'Create list'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Name">
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Gyms" />
          </Field>
          <Field label="Description" hint="Optional.">
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Local fitness businesses" />
          </Field>
        </div>
      </Dialog>
    </>
  );
}
