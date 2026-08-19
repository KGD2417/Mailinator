import { Router } from 'express';
import { z } from 'zod';
import Papa from 'papaparse';
import { prisma } from '../db.js';
import { h, HttpError, parse } from '../lib/http.js';

export const contactsRouter = Router();

const EMAIL = z.string().trim().toLowerCase().email('must be a valid email address');
const STATUSES = ['SUBSCRIBED', 'UNSUBSCRIBED', 'BOUNCED'] as const;

const contactBody = z.object({
  email: EMAIL,
  firstName: z.string().trim().max(120).optional().nullable(),
  lastName: z.string().trim().max(120).optional().nullable(),
  company: z.string().trim().max(200).optional().nullable(),
  industry: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  website: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  country: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  status: z.enum(STATUSES).optional(),
  attributes: z.record(z.string()).optional(),
  tagIds: z.array(z.string()).optional(),
  listIds: z.array(z.string()).optional(),
});

const include = { tags: { include: { tag: true } }, lists: { include: { list: true } } } as const;

const shape = (c: Awaited<ReturnType<typeof prisma.contact.findFirstOrThrow>> & {
  tags?: { tag: { id: string; name: string; color: string } }[];
  lists?: { list: { id: string; name: string } }[];
}) => ({
  ...c,
  attributes: safeParse(c.attributes),
  tags: (c.tags ?? []).map((t) => t.tag),
  lists: (c.lists ?? []).map((l) => l.list),
});

const safeParse = (s: string): Record<string, string> => {
  try {
    return JSON.parse(s || '{}');
  } catch {
    return {};
  }
};

/** GET /api/contacts — search, filter, sort, paginate */
contactsRouter.get(
  '/',
  h(async (req, res) => {
    const q = parse(
      z.object({
        search: z.string().trim().optional(),
        status: z.enum(STATUSES).optional(),
        listId: z.string().optional(),
        tagId: z.string().optional(),
        sort: z.enum(['createdAt', 'email', 'firstName', 'company', 'industry']).default('createdAt'),
        dir: z.enum(['asc', 'desc']).default('desc'),
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(500).default(50),
      }),
      req.query,
    );

    const where = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.listId ? { lists: { some: { listId: q.listId } } } : {}),
      ...(q.tagId ? { tags: { some: { tagId: q.tagId } } } : {}),
      ...(q.search
        ? {
            OR: (['email', 'firstName', 'lastName', 'company', 'industry', 'city'] as const).map((f) => ({
              [f]: { contains: q.search! },
            })),
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.contact.count({ where }),
      prisma.contact.findMany({
        where,
        include,
        orderBy: { [q.sort]: q.dir },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
    ]);

    res.json({ total, page: q.page, pageSize: q.pageSize, contacts: rows.map(shape) });
  }),
);

/** GET /api/contacts/export — CSV of the current filter (or explicit ids) */
contactsRouter.get(
  '/export',
  h(async (req, res) => {
    const ids = String(req.query.ids ?? '').split(',').filter(Boolean);
    const rows = await prisma.contact.findMany({
      where: ids.length ? { id: { in: ids } } : undefined,
      include,
      orderBy: { createdAt: 'desc' },
    });
    const csv = Papa.unparse(
      rows.map((c) => ({
        EMAIL: c.email,
        FIRSTNAME: c.firstName ?? '',
        LASTNAME: c.lastName ?? '',
        COMPANY: c.company ?? '',
        INDUSTRY: c.industry ?? '',
        PHONE: c.phone ?? '',
        WEBSITE: c.website ?? '',
        CITY: c.city ?? '',
        COUNTRY: c.country ?? '',
        STATUS: c.status,
        TAGS: c.tags.map((t) => t.tag.name).join('|'),
        LISTS: c.lists.map((l) => l.list.name).join('|'),
        CREATED: c.createdAt.toISOString(),
      })),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="trisparc-contacts-${Date.now()}.csv"`);
    res.send(csv);
  }),
);

/** POST /api/contacts/audience — live recipient count for the campaign builder. */
contactsRouter.post(
  '/audience',
  h(async (req, res) => {
    const body = parse(
      z.object({
        contactIds: z.array(z.string()).optional(),
        listIds: z.array(z.string()).optional(),
        tagIds: z.array(z.string()).optional(),
      }),
      req.body,
    );
    const or = [
      ...(body.contactIds?.length ? [{ id: { in: body.contactIds } }] : []),
      ...(body.listIds?.length ? [{ lists: { some: { listId: { in: body.listIds } } } }] : []),
      ...(body.tagIds?.length ? [{ tags: { some: { tagId: { in: body.tagIds } } } }] : []),
    ];
    if (!or.length) return res.json({ total: 0, subscribed: 0, excluded: 0 });
    const [total, subscribed] = await Promise.all([
      prisma.contact.count({ where: { OR: or } }),
      prisma.contact.count({ where: { status: 'SUBSCRIBED', OR: or } }),
    ]);
    res.json({ total, subscribed, excluded: total - subscribed });
  }),
);

contactsRouter.get(
  '/:id',
  h(async (req, res) => {
    const c = await prisma.contact.findUnique({ where: { id: req.params.id }, include });
    if (!c) throw new HttpError(404, 'Contact not found');
    res.json(shape(c));
  }),
);

contactsRouter.post(
  '/',
  h(async (req, res) => {
    const body = parse(contactBody, req.body);
    const existing = await prisma.contact.findUnique({ where: { email: body.email } });
    if (existing) throw new HttpError(409, `A contact with ${body.email} already exists`);
    const created = await prisma.contact.create({
      data: {
        ...scalars(body),
        email: body.email,
        attributes: JSON.stringify(body.attributes ?? {}),
        tags: { create: (body.tagIds ?? []).map((tagId) => ({ tagId })) },
        lists: { create: (body.listIds ?? []).map((listId) => ({ listId })) },
      },
      include,
    });
    res.status(201).json(shape(created));
  }),
);

contactsRouter.patch(
  '/:id',
  h(async (req, res) => {
    const body = parse(contactBody.partial(), req.body);
    const found = await prisma.contact.findUnique({ where: { id: req.params.id } });
    if (!found) throw new HttpError(404, 'Contact not found');
    if (body.email && body.email !== found.email) {
      const clash = await prisma.contact.findUnique({ where: { email: body.email } });
      if (clash) throw new HttpError(409, `A contact with ${body.email} already exists`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.tagIds) {
        await tx.contactTag.deleteMany({ where: { contactId: found.id } });
        await tx.contactTag.createMany({ data: body.tagIds.map((tagId) => ({ contactId: found.id, tagId })) });
      }
      if (body.listIds) {
        await tx.contactList.deleteMany({ where: { contactId: found.id } });
        await tx.contactList.createMany({ data: body.listIds.map((listId) => ({ contactId: found.id, listId })) });
      }
      return tx.contact.update({
        where: { id: found.id },
        data: {
          ...scalars(body),
          ...(body.attributes ? { attributes: JSON.stringify(body.attributes) } : {}),
        },
        include,
      });
    });
    res.json(shape(updated));
  }),
);

contactsRouter.delete(
  '/:id',
  h(async (req, res) => {
    await prisma.contact.delete({ where: { id: req.params.id } }).catch(() => {
      throw new HttpError(404, 'Contact not found');
    });
    res.json({ ok: true });
  }),
);

/** POST /api/contacts/bulk — tag / list / status / delete across a selection */
contactsRouter.post(
  '/bulk',
  h(async (req, res) => {
    const body = parse(
      z.object({
        ids: z.array(z.string()).min(1, 'select at least one contact'),
        action: z.enum(['addTags', 'removeTags', 'addToList', 'removeFromList', 'setStatus', 'delete']),
        tagIds: z.array(z.string()).optional(),
        listIds: z.array(z.string()).optional(),
        status: z.enum(STATUSES).optional(),
      }),
      req.body,
    );
    const { ids } = body;

    switch (body.action) {
      case 'addTags': {
        const tagIds = need(body.tagIds, 'tagIds');
        // SQLite has no skipDuplicates, so clear the pairs first to stay idempotent.
        await prisma.contactTag.deleteMany({ where: { contactId: { in: ids }, tagId: { in: tagIds } } });
        await prisma.contactTag.createMany({
          data: ids.flatMap((contactId) => tagIds.map((tagId) => ({ contactId, tagId }))),
        });
        break;
      }
      case 'removeTags':
        await prisma.contactTag.deleteMany({
          where: { contactId: { in: ids }, tagId: { in: need(body.tagIds, 'tagIds') } },
        });
        break;
      case 'addToList': {
        const listIds = need(body.listIds, 'listIds');
        await prisma.contactList.deleteMany({ where: { contactId: { in: ids }, listId: { in: listIds } } });
        await prisma.contactList.createMany({
          data: ids.flatMap((contactId) => listIds.map((listId) => ({ contactId, listId }))),
        });
        break;
      }
      case 'removeFromList':
        await prisma.contactList.deleteMany({
          where: { contactId: { in: ids }, listId: { in: need(body.listIds, 'listIds') } },
        });
        break;
      case 'setStatus':
        await prisma.contact.updateMany({ where: { id: { in: ids } }, data: { status: need(body.status, 'status') } });
        break;
      case 'delete':
        await prisma.contact.deleteMany({ where: { id: { in: ids } } });
        break;
    }
    res.json({ ok: true, affected: ids.length });
  }),
);

/**
 * POST /api/contacts/import — the final step of the CSV wizard.
 * Rows arrive already mapped to attribute names by the client; we re-validate
 * here because the backend is the trust boundary.
 */
contactsRouter.post(
  '/import',
  h(async (req, res) => {
    const body = parse(
      z.object({
        rows: z.array(z.record(z.string())).max(50_000),
        listIds: z.array(z.string()).default([]),
        tagIds: z.array(z.string()).default([]),
        updateExisting: z.boolean().default(true),
      }),
      req.body,
    );

    const seen = new Set<string>();
    const valid: { email: string; row: Record<string, string> }[] = [];
    const invalid: { row: number; email: string; reason: string }[] = [];
    let duplicateInFile = 0;

    body.rows.forEach((row, i) => {
      const raw = (row.EMAIL ?? '').trim().toLowerCase();
      const check = EMAIL.safeParse(raw);
      if (!check.success) {
        invalid.push({ row: i + 1, email: raw, reason: raw ? 'invalid email address' : 'missing email' });
        return;
      }
      if (seen.has(check.data)) {
        duplicateInFile += 1;
        return;
      }
      seen.add(check.data);
      valid.push({ email: check.data, row });
    });

    const existing = await prisma.contact.findMany({
      where: { email: { in: valid.map((v) => v.email) } },
      select: { id: true, email: true },
    });
    const existingByEmail = new Map(existing.map((e) => [e.email, e.id]));

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const { email, row } of valid) {
      const data = fromRow(row);
      const id = existingByEmail.get(email);
      if (id) {
        if (!body.updateExisting) {
          skipped += 1;
          continue;
        }
        await prisma.contact.update({ where: { id }, data });
        updated += 1;
        await attach(id, body.listIds, body.tagIds);
      } else {
        const c = await prisma.contact.create({ data: { email, ...data } });
        created += 1;
        await attach(c.id, body.listIds, body.tagIds);
      }
    }

    res.json({
      total: body.rows.length,
      created,
      updated,
      skipped,
      duplicateInFile,
      duplicateExisting: existingByEmail.size,
      invalid,
    });
  }),
);

const STANDARD = new Set([
  'EMAIL', 'FIRSTNAME', 'LASTNAME', 'COMPANY', 'INDUSTRY', 'PHONE', 'WEBSITE', 'CITY', 'COUNTRY',
]);

/** Map a wizard row onto columns, stashing anything unrecognised in `attributes`. */
function fromRow(row: Record<string, string>) {
  const custom: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    if (!STANDARD.has(k) && v?.trim()) custom[k] = v.trim();
  }
  const val = (k: string) => row[k]?.trim() || null;
  return {
    firstName: val('FIRSTNAME'),
    lastName: val('LASTNAME'),
    company: val('COMPANY'),
    industry: val('INDUSTRY'),
    phone: val('PHONE'),
    website: val('WEBSITE'),
    city: val('CITY'),
    country: val('COUNTRY'),
    attributes: JSON.stringify(custom),
  };
}

async function attach(contactId: string, listIds: string[], tagIds: string[]) {
  if (listIds.length) {
    await prisma.contactList.deleteMany({ where: { contactId, listId: { in: listIds } } });
    await prisma.contactList.createMany({ data: listIds.map((listId) => ({ contactId, listId })) });
  }
  if (tagIds.length) {
    await prisma.contactTag.deleteMany({ where: { contactId, tagId: { in: tagIds } } });
    await prisma.contactTag.createMany({ data: tagIds.map((tagId) => ({ contactId, tagId })) });
  }
}

function scalars(b: Partial<z.infer<typeof contactBody>>) {
  const { attributes: _a, tagIds: _t, listIds: _l, ...rest } = b;
  return rest;
}

function need<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new HttpError(400, `${name} is required for this action`);
  return value;
}
