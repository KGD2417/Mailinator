import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { h, HttpError, parse } from '../lib/http.js';
import { contactVars, render } from '../lib/personalize.js';
import { ensureCompliance, htmlToText, unsubscribeUrl, wrapEmail } from '../lib/compliance.js';
import { resolveReplyTo, resolveSender } from '../lib/sender.js';
import { chunk, MAX_VERSIONS_PER_REQUEST, sendBatch, type MessageVersion } from '../services/brevo/email.js';
import { BrevoError } from '../services/brevo/client.js';
import { env } from '../env.js';

export const campaignsRouter = Router();

/** Recipients per Brevo request. Below the 2000 hard cap; small enough for smooth progress. */
const BATCH_SIZE = Math.min(200, MAX_VERSIONS_PER_REQUEST);
/** Pause between batches so we stay well inside Brevo's rate limits. */
const BATCH_PAUSE_MS = 350;

const campaignBody = z.object({
  name: z.string().trim().min(1, 'name is required').max(200),
  subject: z.string().trim().max(300).default(''),
  previewText: z.string().trim().max(300).optional().nullable(),
  fromName: z.string().trim().max(120).optional(),
  fromEmail: z.string().trim().email().optional(),
  replyTo: z.union([z.string().trim().email(), z.literal('')]).optional().nullable(),
  htmlContent: z.string().default(''),
  textContent: z.string().optional().nullable(),
  templateId: z.string().optional().nullable(),
  contactIds: z.array(z.string()).optional(),
  listIds: z.array(z.string()).optional(),
  tagIds: z.array(z.string()).optional(),
});

campaignsRouter.get(
  '/',
  h(async (_req, res) => {
    const rows = await prisma.campaign.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { recipients: true } } },
    });
    res.json(rows.map((c) => ({ ...c, recipientCount: c._count.recipients })));
  }),
);

campaignsRouter.get(
  '/:id',
  h(async (req, res) => {
    const c = await prisma.campaign.findUnique({
      where: { id: req.params.id },
      include: {
        recipients: {
          orderBy: { email: 'asc' },
          include: { contact: { select: { id: true, firstName: true, lastName: true, company: true } } },
        },
      },
    });
    if (!c) throw new HttpError(404, 'Campaign not found');
    res.json({ ...c, recipientCount: c.recipients.length });
  }),
);

/** Lightweight polling endpoint driving the send-progress bar. */
campaignsRouter.get(
  '/:id/progress',
  h(async (req, res) => {
    const c = await prisma.campaign.findUnique({
      where: { id: req.params.id },
      select: { id: true, status: true, sentCount: true, failedCount: true, error: true, sentAt: true },
    });
    if (!c) throw new HttpError(404, 'Campaign not found');
    const groups = await prisma.campaignRecipient.groupBy({
      by: ['status'],
      where: { campaignId: c.id },
      _count: true,
    });
    const by = Object.fromEntries(groups.map((g) => [g.status, g._count]));
    const total = groups.reduce((n, g) => n + g._count, 0);
    res.json({
      ...c,
      total,
      sent: by.SENT ?? 0,
      failed: by.FAILED ?? 0,
      skipped: by.SKIPPED ?? 0,
      remaining: by.PENDING ?? 0,
    });
  }),
);

campaignsRouter.post(
  '/',
  h(async (req, res) => {
    const body = parse(campaignBody, req.body);
    const sender = resolveSender(body);
    const campaign = await prisma.campaign.create({
      data: {
        name: body.name,
        subject: body.subject,
        previewText: body.previewText ?? null,
        fromName: sender.name!,
        fromEmail: sender.email,
        replyTo: body.replyTo || env.replyTo || null,
        htmlContent: body.htmlContent,
        textContent: body.textContent ?? null,
        templateId: body.templateId ?? null,
      },
    });
    const recipientCount = await setRecipients(campaign.id, body);
    res.status(201).json({ ...campaign, recipientCount });
  }),
);

campaignsRouter.patch(
  '/:id',
  h(async (req, res) => {
    const body = parse(campaignBody.partial(), req.body);
    const existing = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new HttpError(404, 'Campaign not found');
    if (existing.status === 'SENDING') throw new HttpError(409, 'Cannot edit a campaign while it is sending');
    if (existing.status === 'COMPLETED') throw new HttpError(409, 'Completed campaigns are read-only — duplicate it instead');

    const updated = await prisma.campaign.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.subject !== undefined ? { subject: body.subject } : {}),
        ...(body.previewText !== undefined ? { previewText: body.previewText } : {}),
        ...(body.fromName !== undefined ? { fromName: body.fromName } : {}),
        ...(body.fromEmail !== undefined ? { fromEmail: body.fromEmail } : {}),
        ...(body.replyTo !== undefined ? { replyTo: body.replyTo || null } : {}),
        ...(body.htmlContent !== undefined ? { htmlContent: body.htmlContent } : {}),
        ...(body.textContent !== undefined ? { textContent: body.textContent } : {}),
        ...(body.templateId !== undefined ? { templateId: body.templateId } : {}),
      },
    });
    const recipientCount =
      body.contactIds || body.listIds || body.tagIds
        ? await setRecipients(updated.id, body)
        : await prisma.campaignRecipient.count({ where: { campaignId: updated.id } });
    res.json({ ...updated, recipientCount });
  }),
);

campaignsRouter.post(
  '/:id/duplicate',
  h(async (req, res) => {
    const c = await prisma.campaign.findUnique({ where: { id: req.params.id }, include: { recipients: true } });
    if (!c) throw new HttpError(404, 'Campaign not found');
    const copy = await prisma.campaign.create({
      data: {
        name: `${c.name} (copy)`,
        subject: c.subject,
        previewText: c.previewText,
        fromName: c.fromName,
        fromEmail: c.fromEmail,
        replyTo: c.replyTo,
        htmlContent: c.htmlContent,
        textContent: c.textContent,
        templateId: c.templateId,
      },
    });
    if (c.recipients.length) {
      await prisma.campaignRecipient.createMany({
        data: c.recipients.map((r) => ({ campaignId: copy.id, contactId: r.contactId, email: r.email })),
      });
    }
    res.status(201).json({ ...copy, recipientCount: c.recipients.length });
  }),
);

campaignsRouter.delete(
  '/:id',
  h(async (req, res) => {
    const c = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    if (!c) throw new HttpError(404, 'Campaign not found');
    if (c.status === 'SENDING') throw new HttpError(409, 'Cannot delete a campaign while it is sending');
    await prisma.campaign.delete({ where: { id: c.id } });
    res.json({ ok: true });
  }),
);

/**
 * POST /api/campaigns/:id/send
 *
 * Claims the campaign with a conditional UPDATE first: a second click (or a
 * second tab) finds status already SENDING and gets a 409 instead of a
 * duplicate send. The actual delivery runs detached; the UI polls /progress.
 */
campaignsRouter.post(
  '/:id/send',
  h(async (req, res) => {
    const campaign = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    if (!campaign) throw new HttpError(404, 'Campaign not found');
    if (!campaign.subject.trim()) throw new HttpError(400, 'Campaign needs a subject before sending');
    if (!campaign.htmlContent.trim()) throw new HttpError(400, 'Campaign needs email content before sending');

    // Retrying a failed send requeues the recipients that failed; ones already
    // delivered stay SENT so nobody is emailed twice.
    if (campaign.status === 'FAILED') {
      await prisma.campaignRecipient.updateMany({
        where: { campaignId: campaign.id, status: 'FAILED' },
        data: { status: 'PENDING', error: null },
      });
    }

    const pending = await prisma.campaignRecipient.count({
      where: { campaignId: campaign.id, status: 'PENDING' },
    });
    if (pending === 0) throw new HttpError(400, 'This campaign has no pending recipients');

    const claim = await prisma.campaign.updateMany({
      where: { id: campaign.id, status: { in: ['DRAFT', 'FAILED'] } },
      data: { status: 'SENDING', startedAt: new Date(), error: null },
    });
    if (claim.count === 0) {
      throw new HttpError(409, `Campaign is already ${campaign.status.toLowerCase()} — send blocked`);
    }

    void runCampaign(campaign.id).catch(async (err: unknown) => {
      console.error('[campaign] unrecoverable send failure', err instanceof Error ? err.message : err);
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { status: 'FAILED', error: err instanceof Error ? err.message : 'Unknown error' },
      });
    });

    res.status(202).json({ ok: true, campaignId: campaign.id, queued: pending });
  }),
);

/** Materialize the recipient set from any mix of explicit contacts, lists and tags. */
async function setRecipients(
  campaignId: string,
  sel: { contactIds?: string[]; listIds?: string[]; tagIds?: string[] },
): Promise<number> {
  const where = {
    status: 'SUBSCRIBED',
    OR: [
      ...(sel.contactIds?.length ? [{ id: { in: sel.contactIds } }] : []),
      ...(sel.listIds?.length ? [{ lists: { some: { listId: { in: sel.listIds } } } }] : []),
      ...(sel.tagIds?.length ? [{ tags: { some: { tagId: { in: sel.tagIds } } } }] : []),
    ],
  };
  const contacts = where.OR.length
    ? await prisma.contact.findMany({ where, select: { id: true, email: true } })
    : [];

  await prisma.campaignRecipient.deleteMany({ where: { campaignId, status: 'PENDING' } });
  if (contacts.length) {
    const already = await prisma.campaignRecipient.findMany({
      where: { campaignId },
      select: { contactId: true },
    });
    const seen = new Set(already.map((a) => a.contactId));
    const fresh = contacts.filter((c) => !seen.has(c.id));
    if (fresh.length) {
      await prisma.campaignRecipient.createMany({
        data: fresh.map((c) => ({ campaignId, contactId: c.id, email: c.email })),
      });
    }
  }
  return prisma.campaignRecipient.count({ where: { campaignId } });
}

/** Batched, personalized delivery. One Brevo request per BATCH_SIZE recipients. */
async function runCampaign(campaignId: string) {
  const campaign = await prisma.campaign.findUniqueOrThrow({ where: { id: campaignId } });
  const sender = resolveSender(campaign);
  const replyTo = resolveReplyTo(campaign);

  const baseHtml = wrapEmail(ensureCompliance(campaign.htmlContent, sender.name!, sender.email));
  const baseText = campaign.textContent?.trim() || htmlToText(baseHtml);

  const recipients = await prisma.campaignRecipient.findMany({
    where: { campaignId, status: 'PENDING' },
    include: { contact: true },
  });

  // Anyone who unsubscribed between scheduling and sending is dropped, never mailed.
  const sendable = [];
  for (const r of recipients) {
    if (r.contact.status !== 'SUBSCRIBED') {
      await prisma.campaignRecipient.update({
        where: { id: r.id },
        data: { status: 'SKIPPED', error: `contact is ${r.contact.status.toLowerCase()}` },
      });
    } else {
      sendable.push(r);
    }
  }

  for (const batch of chunk(sendable, BATCH_SIZE)) {
    const versions: MessageVersion[] = batch.map((r) => {
      const vars = contactVars(r.contact, { UNSUBSCRIBE_URL: unsubscribeUrl(r.contact.unsubToken) });
      return {
        to: [{ email: r.email, name: [r.contact.firstName, r.contact.lastName].filter(Boolean).join(' ') || undefined }],
        subject: render(campaign.subject, vars),
        htmlContent: render(baseHtml, vars),
        textContent: render(baseText, vars),
      };
    });

    try {
      const result = await sendBatch({
        sender,
        replyTo,
        subject: campaign.subject,
        htmlContent: baseHtml,
        textContent: baseText,
        tags: [`campaign:${campaignId}`],
        headers: { 'X-TriSparc-Campaign': campaignId },
        versions,
      });
      const ids = result.messageIds ?? [];
      await prisma.$transaction(
        batch.map((r, i) =>
          prisma.campaignRecipient.update({
            where: { id: r.id },
            data: { status: 'SENT', messageId: ids[i] ?? result.messageId ?? null, sentAt: new Date(), error: null },
          }),
        ),
      );
      await prisma.emailEvent.createMany({
        data: batch.map((r, i) => ({
          campaignId,
          contactId: r.contactId,
          email: r.email,
          type: 'sent',
          messageId: ids[i] ?? result.messageId ?? null,
        })),
      });
    } catch (err) {
      const message = err instanceof BrevoError ? err.message : err instanceof Error ? err.message : 'Send failed';
      await prisma.campaignRecipient.updateMany({
        where: { id: { in: batch.map((r) => r.id) } },
        data: { status: 'FAILED', error: message.slice(0, 500) },
      });
      await prisma.emailEvent.createMany({
        data: batch.map((r) => ({
          campaignId,
          contactId: r.contactId,
          email: r.email,
          type: 'failed',
          detail: message.slice(0, 500),
        })),
      });
    }

    const counts = await countRecipients(campaignId);
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { sentCount: counts.sent, failedCount: counts.failed },
    });

    if (BATCH_PAUSE_MS) await new Promise((r) => setTimeout(r, BATCH_PAUSE_MS));
  }

  const final = await countRecipients(campaignId);
  await prisma.campaign.update({
    where: { id: campaignId },
    data: {
      status: final.sent > 0 ? 'COMPLETED' : 'FAILED',
      sentCount: final.sent,
      failedCount: final.failed,
      sentAt: new Date(),
      error: final.sent === 0 ? 'Every recipient failed — check Settings → Brevo' : null,
    },
  });
}

async function countRecipients(campaignId: string) {
  const groups = await prisma.campaignRecipient.groupBy({
    by: ['status'],
    where: { campaignId },
    _count: true,
  });
  const by = Object.fromEntries(groups.map((g) => [g.status, g._count]));
  return { sent: by.SENT ?? 0, failed: by.FAILED ?? 0, pending: by.PENDING ?? 0, skipped: by.SKIPPED ?? 0 };
}
