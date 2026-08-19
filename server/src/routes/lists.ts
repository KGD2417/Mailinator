import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { h, HttpError, parse } from '../lib/http.js';

export const listsRouter = Router();

const body = z.object({
  name: z.string().trim().min(1, 'name is required').max(120),
  description: z.string().trim().max(500).optional().nullable(),
});

listsRouter.get(
  '/',
  h(async (_req, res) => {
    const lists = await prisma.list.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { contacts: true } } },
    });
    res.json(lists.map((l) => ({ ...l, contactCount: l._count.contacts })));
  }),
);

listsRouter.post(
  '/',
  h(async (req, res) => {
    const data = parse(body, req.body);
    const clash = await prisma.list.findUnique({ where: { name: data.name } });
    if (clash) throw new HttpError(409, `A list named "${data.name}" already exists`);
    res.status(201).json(await prisma.list.create({ data }));
  }),
);

listsRouter.patch(
  '/:id',
  h(async (req, res) => {
    const data = parse(body.partial(), req.body);
    const updated = await prisma.list.update({ where: { id: req.params.id }, data }).catch(() => {
      throw new HttpError(404, 'List not found');
    });
    res.json(updated);
  }),
);

listsRouter.delete(
  '/:id',
  h(async (req, res) => {
    await prisma.list.delete({ where: { id: req.params.id } }).catch(() => {
      throw new HttpError(404, 'List not found');
    });
    res.json({ ok: true });
  }),
);

export const tagsRouter = Router();

tagsRouter.get(
  '/',
  h(async (_req, res) => {
    const tags = await prisma.tag.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { contacts: true } } },
    });
    res.json(tags.map((t) => ({ ...t, contactCount: t._count.contacts })));
  }),
);

tagsRouter.post(
  '/',
  h(async (req, res) => {
    const data = parse(
      z.object({
        name: z.string().trim().min(1).max(60).transform((s) => s.toUpperCase().replace(/\s+/g, '_')),
        color: z.string().trim().max(20).default('slate'),
      }),
      req.body,
    );
    const existing = await prisma.tag.findUnique({ where: { name: data.name } });
    if (existing) return res.json(existing);
    res.status(201).json(await prisma.tag.create({ data }));
  }),
);

tagsRouter.delete(
  '/:id',
  h(async (req, res) => {
    await prisma.tag.delete({ where: { id: req.params.id } }).catch(() => {
      throw new HttpError(404, 'Tag not found');
    });
    res.json({ ok: true });
  }),
);
