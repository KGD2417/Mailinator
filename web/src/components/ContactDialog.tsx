import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, useApi } from '@/lib/api';
import type { Contact, List, Tag } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/input';
import { ChipSelect } from '@/components/ui/chip-select';

type Form = {
  email: string; firstName: string; lastName: string; company: string; industry: string;
  phone: string; website: string; city: string; country: string; notes: string;
  status: Contact['status']; tagIds: string[]; listIds: string[];
};

const blank = (): Form => ({
  email: '', firstName: '', lastName: '', company: '', industry: '',
  phone: '', website: '', city: '', country: '', notes: '',
  status: 'SUBSCRIBED', tagIds: [], listIds: [],
});

export function ContactDialog({
  open,
  contact,
  onClose,
  onSaved,
}: {
  open: boolean;
  contact: Contact | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Form>(blank());
  const [saving, setSaving] = useState(false);
  const { data: lists } = useApi<List[]>(open ? '/lists' : null);
  const { data: tags } = useApi<Tag[]>(open ? '/tags' : null);

  useEffect(() => {
    if (!open) return;
    setForm(
      contact
        ? {
            email: contact.email,
            firstName: contact.firstName ?? '', lastName: contact.lastName ?? '',
            company: contact.company ?? '', industry: contact.industry ?? '',
            phone: contact.phone ?? '', website: contact.website ?? '',
            city: contact.city ?? '', country: contact.country ?? '', notes: contact.notes ?? '',
            status: contact.status,
            tagIds: contact.tags.map((t) => t.id),
            listIds: contact.lists.map((l) => l.id),
          }
        : blank(),
    );
  }, [open, contact]);

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    setSaving(true);
    try {
      // Empty strings become null so blank optional fields do not overwrite with "".
      const payload = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? null : v]),
      );
      payload.email = form.email.trim();
      if (contact) await api.patch(`/contacts/${contact.id}`, payload);
      else await api.post('/contacts', payload);
      toast.success(contact ? 'Contact updated' : 'Contact added');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save contact');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={contact ? 'Edit contact' : 'Add contact'}
      description={contact?.email}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="brand" loading={saving} disabled={!form.email.trim()} onClick={save}>
            {contact ? 'Save changes' : 'Add contact'}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Email" className="sm:col-span-2">
          <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@company.com" />
        </Field>
        <Field label="First name"><Input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} /></Field>
        <Field label="Last name"><Input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} /></Field>
        <Field label="Company"><Input value={form.company} onChange={(e) => set({ company: e.target.value })} /></Field>
        <Field label="Industry"><Input value={form.industry} onChange={(e) => set({ industry: e.target.value })} /></Field>
        <Field label="Phone"><Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="Website"><Input value={form.website} onChange={(e) => set({ website: e.target.value })} /></Field>
        <Field label="City"><Input value={form.city} onChange={(e) => set({ city: e.target.value })} /></Field>
        <Field label="Country"><Input value={form.country} onChange={(e) => set({ country: e.target.value })} /></Field>
        <Field label="Status">
          <Select value={form.status} onChange={(e) => set({ status: e.target.value as Contact['status'] })}>
            <option value="SUBSCRIBED">Subscribed</option>
            <option value="UNSUBSCRIBED">Unsubscribed</option>
            <option value="BOUNCED">Bounced</option>
          </Select>
        </Field>
        <Field label="Notes"><Input value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
        <Field label="Lists" className="sm:col-span-2">
          <ChipSelect
            options={(lists ?? []).map((l) => ({ id: l.id, label: l.name }))}
            value={form.listIds}
            onChange={(listIds) => set({ listIds })}
            empty="No lists yet."
          />
        </Field>
        <Field label="Tags" className="sm:col-span-2">
          <ChipSelect
            options={(tags ?? []).map((t) => ({ id: t.id, label: t.name }))}
            value={form.tagIds}
            onChange={(tagIds) => set({ tagIds })}
            empty="No tags yet."
          />
        </Field>
      </div>
    </Dialog>
  );
}
