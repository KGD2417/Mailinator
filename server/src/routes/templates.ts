import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { h, HttpError, parse } from '../lib/http.js';

export const templatesRouter = Router();

const body = z.object({
  name: z.string().trim().min(1, 'name is required').max(160),
  description: z.string().trim().max(500).optional().nullable(),
  subject: z.string().trim().max(300).default(''),
  previewText: z.string().trim().max(300).optional().nullable(),
  htmlContent: z.string().default(''),
  textContent: z.string().optional().nullable(),
});

templatesRouter.get(
  '/',
  h(async (_req, res) => {
    res.json(await prisma.template.findMany({ orderBy: { updatedAt: 'desc' } }));
  }),
);

templatesRouter.get(
  '/:id',
  h(async (req, res) => {
    const t = await prisma.template.findUnique({ where: { id: req.params.id } });
    if (!t) throw new HttpError(404, 'Template not found');
    res.json(t);
  }),
);

templatesRouter.post(
  '/',
  h(async (req, res) => {
    res.status(201).json(await prisma.template.create({ data: parse(body, req.body) }));
  }),
);

templatesRouter.patch(
  '/:id',
  h(async (req, res) => {
    const updated = await prisma.template
      .update({ where: { id: req.params.id }, data: parse(body.partial(), req.body) })
      .catch(() => {
        throw new HttpError(404, 'Template not found');
      });
    res.json(updated);
  }),
);

templatesRouter.post(
  '/:id/duplicate',
  h(async (req, res) => {
    const t = await prisma.template.findUnique({ where: { id: req.params.id } });
    if (!t) throw new HttpError(404, 'Template not found');
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = t;
    res.status(201).json(await prisma.template.create({ data: { ...rest, name: `${t.name} (copy)` } }));
  }),
);

templatesRouter.delete(
  '/:id',
  h(async (req, res) => {
    await prisma.template.delete({ where: { id: req.params.id } }).catch(() => {
      throw new HttpError(404, 'Template not found');
    });
    res.json({ ok: true });
  }),
);
