import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Pencil, Plus, Search, Trash2, Upload, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { Contact, List, Tag } from '@/lib/types';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Badge, statusTone, tagTone } from '@/components/ui/badge';
import { SortTh, Table, Td, Th, Tr } from '@/components/ui/table';
import { Checkbox, EmptyState, TableSkeleton } from '@/components/ui/misc';
import { ContactDialog } from '@/components/ContactDialog';
import { ImportWizard } from '@/components/ImportWizard';
import { displayName, formatDate, formatNumber, initials } from '@/lib/utils';

type Page = { total: number; page: number; pageSize: number; contacts: Contact[] };

export default function Contacts() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [listId, setListId] = useState(params.get('listId') ?? '');
  const [tagId, setTagId] = useState('');
  const [sort, setSort] = useState('createdAt');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Contact | null>(null);
  const [dialogOpen, setDialogOpen] = useState(params.get('new') === '1');
  const [importOpen, setImportOpen] = useState(params.get('import') === '1');
  const [bulkAction, setBulkAction] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const query = useMemo(() => {
    const q = new URLSearchParams({ sort, dir, page: String(page), pageSize: '50' });
    if (debounced) q.set('search', debounced);
    if (status) q.set('status', status);
    if (listId) q.set('listId', listId);
    if (tagId) q.set('tagId', tagId);
    return `/contacts?${q}`;
  }, [debounced, status, listId, tagId, sort, dir, page]);

  const { data, loading, refetch } = useApi<Page>(query);
  const { data: lists, refetch: refetchLists } = useApi<List[]>('/lists');
  const { data: tags, refetch: refetchTags } = useApi<Tag[]>('/tags');

  const rows = data?.contacts ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 50)));
  const allSelected = rows.length > 0 && rows.every((c) => selected.has(c.id));

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const onSort = (field: string) => {
    if (sort === field) setDir(dir === 'asc' ? 'desc' : 'asc');
    else {
      setSort(field);
      setDir('asc');
    }
  };

  const runBulk = async (value: string) => {
    if (!value || selected.size === 0) return;
    const ids = [...selected];
    const [action, arg] = value.split(':');
    try {
      if (action === 'delete' && !confirm(`Delete ${ids.length} contact(s)? This cannot be undone.`)) return;
      await api.post('/contacts/bulk', {
        ids,
        action,
        ...(action === 'addTags' || action === 'removeTags' ? { tagIds: [arg] } : {}),
        ...(action === 'addToList' || action === 'removeFromList' ? { listIds: [arg] } : {}),
        ...(action === 'setStatus' ? { status: arg } : {}),
      });
      toast.success(`Updated ${ids.length} contact(s)`);
      setSelected(new Set());
      void refetch();
      void refetchLists();
      void refetchTags();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk action failed');
    } finally {
      setBulkAction('');
    }
  };

  const removeOne = async (c: Contact) => {
    if (!confirm(`Delete ${c.email}?`)) return;
    await api.del(`/contacts/${c.id}`);
    toast.success('Contact deleted');
    void refetch();
  };

  const exportCsv = () => {
    const ids = selected.size ? `?ids=${[...selected].join(',')}` : '';
    window.open(`/api/contacts/export${ids}`, '_blank');
  };

  const closeDialogs = () => {
    setDialogOpen(false);
    setImportOpen(false);
    setEditing(null);
    if (params.has('new') || params.has('import')) setParams({}, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Contacts"
        description={data ? `${formatNumber(data.total)} contacts in your local database` : 'Loading…'}
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}>
              <Download /> Export {selected.size ? `(${selected.size})` : 'CSV'}
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload /> Import CSV
            </Button>
            <Button variant="brand" onClick={() => { setEditing(null); setDialogOpen(true); }}>
              <Plus /> Add contact
            </Button>
          </>
        }
      />

      <div className="space-y-4 p-7">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, company, industry…"
            />
          </div>
          <Select className="w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Any status</option>
            <option value="SUBSCRIBED">Subscribed</option>
            <option value="UNSUBSCRIBED">Unsubscribed</option>
            <option value="BOUNCED">Bounced</option>
          </Select>
          <Select className="w-44" value={listId} onChange={(e) => { setListId(e.target.value); setPage(1); }}>
            <option value="">All lists</option>
            {(lists ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
          <Select className="w-40" value={tagId} onChange={(e) => { setTagId(e.target.value); setPage(1); }}>
            <option value="">All tags</option>
            {(tags ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          {(status || listId || tagId || search) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setStatus(''); setListId(''); setTagId(''); setSearch(''); setPage(1); }}
            >
              <X /> Clear
            </Button>
          )}
        </div>

        {selected.size > 0 && (
          <div className="animate-in-up flex flex-wrap items-center gap-2 rounded-lg border border-brand/25 bg-brand-soft px-3 py-2">
            <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
            <Select className="h-8 w-56 bg-surface" value={bulkAction} onChange={(e) => { setBulkAction(e.target.value); void runBulk(e.target.value); }}>
              <option value="">Bulk action…</option>
              <optgroup label="Add tag">
                {(tags ?? []).map((t) => <option key={t.id} value={`addTags:${t.id}`}>Add tag {t.name}</option>)}
              </optgroup>
              <optgroup label="Remove tag">
                {(tags ?? []).map((t) => <option key={t.id} value={`removeTags:${t.id}`}>Remove tag {t.name}</option>)}
              </optgroup>
              <optgroup label="Lists">
                {(lists ?? []).map((l) => <option key={`a${l.id}`} value={`addToList:${l.id}`}>Add to {l.name}</option>)}
                {(lists ?? []).map((l) => <option key={`r${l.id}`} value={`removeFromList:${l.id}`}>Remove from {l.name}</option>)}
              </optgroup>
              <optgroup label="Status">
                <option value="setStatus:SUBSCRIBED">Mark subscribed</option>
                <option value="setStatus:UNSUBSCRIBED">Mark unsubscribed</option>
              </optgroup>
              <option value="delete">Delete selected</option>
            </Select>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>Clear selection</Button>
          </div>
        )}

        <Card className="overflow-hidden">
          {loading ? (
            <TableSkeleton rows={8} cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title={debounced || status || listId || tagId ? 'No contacts match those filters' : 'No contacts yet'}
              description={
                debounced || status || listId || tagId
                  ? 'Try clearing a filter or searching for something else.'
                  : 'Import a CSV of leads, or add your first contact by hand.'
              }
              action={
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}><Upload /> Import CSV</Button>
                  <Button variant="brand" size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}><Plus /> Add contact</Button>
                </div>
              }
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th className="w-10">
                    <Checkbox
                      label="Select all"
                      checked={allSelected}
                      indeterminate={selected.size > 0}
                      onChange={(v) => setSelected(v ? new Set(rows.map((c) => c.id)) : new Set())}
                    />
                  </Th>
                  <SortTh label="Name" field="firstName" sort={sort} dir={dir} onSort={onSort} />
                  <SortTh label="Email" field="email" sort={sort} dir={dir} onSort={onSort} />
                  <SortTh label="Company" field="company" sort={sort} dir={dir} onSort={onSort} />
                  <SortTh label="Industry" field="industry" sort={sort} dir={dir} onSort={onSort} />
                  <Th>Phone</Th>
                  <Th>Tags</Th>
                  <Th>Lists</Th>
                  <Th>Status</Th>
                  <SortTh label="Created" field="createdAt" sort={sort} dir={dir} onSort={onSort} />
                  <Th className="w-20" />
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <Tr key={c.id}>
                    <Td><Checkbox label={`Select ${c.email}`} checked={selected.has(c.id)} onChange={() => toggle(c.id)} /></Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/[0.06] text-[10px] font-semibold text-ink/70">
                          {initials(c.firstName, c.lastName, c.email)}
                        </span>
                        <span className="max-w-[160px] truncate font-medium">{displayName(c)}</span>
                      </div>
                    </Td>
                    <Td className="max-w-[220px] truncate text-muted">{c.email}</Td>
                    <Td className="max-w-[160px] truncate">{c.company || '—'}</Td>
                    <Td className="max-w-[130px] truncate text-muted">{c.industry || '—'}</Td>
                    <Td className="whitespace-nowrap text-muted">{c.phone || '—'}</Td>
                    <Td>
                      <div className="flex max-w-[180px] flex-wrap gap-1">
                        {c.tags.slice(0, 2).map((t) => <Badge key={t.id} tone={tagTone(t.color)}>{t.name}</Badge>)}
                        {c.tags.length > 2 && <Badge>+{c.tags.length - 2}</Badge>}
                        {c.tags.length === 0 && <span className="text-muted">—</span>}
                      </div>
                    </Td>
                    <Td>
                      <div className="flex max-w-[170px] flex-wrap gap-1">
                        {c.lists.slice(0, 1).map((l) => <Badge key={l.id} tone="brand">{l.name}</Badge>)}
                        {c.lists.length > 1 && <Badge>+{c.lists.length - 1}</Badge>}
                        {c.lists.length === 0 && <span className="text-muted">—</span>}
                      </div>
                    </Td>
                    <Td><Badge tone={statusTone(c.status)}>{c.status}</Badge></Td>
                    <Td className="whitespace-nowrap text-muted">{formatDate(c.createdAt)}</Td>
                    <Td>
                      <div className="flex justify-end gap-0.5">
                        <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => { setEditing(c); setDialogOpen(true); }}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Delete" className="hover:text-red-600" onClick={() => void removeOne(c)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-[13px] text-muted">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        )}
      </div>

      <ContactDialog open={dialogOpen} contact={editing} onClose={closeDialogs} onSaved={() => { void refetch(); void refetchLists(); }} />
      <ImportWizard open={importOpen} onClose={closeDialogs} onDone={() => { void refetch(); void refetchLists(); }} />
    </>
  );
}
