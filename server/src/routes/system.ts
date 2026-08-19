import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { env, hasApiKey } from '../env.js';
import { h, parse } from '../lib/http.js';
import { getAccount, listDomains, listSenders } from '../services/brevo/client.js';
import { getEvents } from '../services/brevo/email.js';

export const systemRouter = Router();

systemRouter.get('/health', (_req, res) => res.json({ ok: true, service: 'trisparc-mail', time: new Date().toISOString() }));

/**
 * GET /api/brevo/status — connection check. The API key is never returned;
 * only a boolean and a masked hint that the key is present.
 */
systemRouter.get(
  '/brevo/status',
  h(async (_req, res) => {
    const sender = { name: env.senderName, email: env.senderEmail };
    const replyTo = env.replyTo || null;

    if (!hasApiKey()) {
      return res.json({
        connected: false,
        configured: false,
        error: 'BREVO_API_KEY is missing from the backend .env file',
        sender,
        replyTo,
      });
    }

    try {
      const [account, senders, domains] = await Promise.all([
        getAccount(),
        listSenders().catch(() => ({ senders: [] })),
        listDomains().catch(() => ({ domains: [] })),
      ]);
      const domain = sender.email.split('@')[1];
      const match = domains.domains?.find((d) => d.domain === domain);
      return res.json({
        connected: true,
        configured: true,
        account: { email: account.email, company: account.companyName ?? null, plan: account.plan ?? [] },
        sender,
        replyTo,
        senderVerified: senders.senders?.some((s) => s.email.toLowerCase() === sender.email.toLowerCase()) ?? false,
        domain: match ? { name: match.domain, authenticated: match.authenticated, verified: match.verified } : { name: domain, authenticated: false, verified: false },
      });
    } catch (err) {
      return res.json({
        connected: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Could not reach Brevo',
        sender,
        replyTo,
      });
    }
  }),
);

/** GET /api/stats — dashboard cards. */
systemRouter.get(
  '/stats',
  h(async (_req, res) => {
    const [contacts, subscribed, campaigns, sent, failed, recentCampaigns, recentContacts, lists, templates] =
      await Promise.all([
        prisma.contact.count(),
        prisma.contact.count({ where: { status: 'SUBSCRIBED' } }),
        prisma.campaign.count(),
        prisma.campaignRecipient.count({ where: { status: 'SENT' } }),
        prisma.campaignRecipient.count({ where: { status: 'FAILED' } }),
        prisma.campaign.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: { _count: { select: { recipients: true } } },
        }),
        prisma.contact.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
        prisma.list.count(),
        prisma.template.count(),
      ]);
    const attempted = sent + failed;
    res.json({
      contacts,
      subscribed,
      campaigns,
      lists,
      templates,
      emailsSent: sent,
      emailsFailed: failed,
      successRate: attempted ? Number(((sent / attempted) * 100).toFixed(1)) : 100,
      recentCampaigns: recentCampaigns.map((c) => ({ ...c, recipientCount: c._count.recipients })),
      recentContacts,
    });
  }),
);

/**
 * GET /api/analytics/campaigns/:id — local send results, enriched with Brevo
 * delivery events when they are available for this campaign's tag.
 */
systemRouter.get(
  '/analytics/campaigns/:id',
  h(async (req, res) => {
    const campaign = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    if (!campaign) return res.status(404).json({ error: 'Campaign not found' });

    const groups = await prisma.campaignRecipient.groupBy({
      by: ['status'],
      where: { campaignId: campaign.id },
      _count: true,
    });
    const by = Object.fromEntries(groups.map((g) => [g.status, g._count]));
    const sent = by.SENT ?? 0;
    const failed = by.FAILED ?? 0;

    const local = {
      recipients: groups.reduce((n, g) => n + g._count, 0),
      sent,
      failed,
      skipped: by.SKIPPED ?? 0,
      pending: by.PENDING ?? 0,
      successRate: sent + failed ? Number(((sent / (sent + failed)) * 100).toFixed(1)) : 0,
    };

    let delivery: Record<string, number> | null = null;
    let deliveryError: string | null = null;
    if (hasApiKey() && sent > 0) {
      try {
        const { events } = await getEvents({ tags: `campaign:${campaign.id}`, limit: 2500 });
        delivery = events.reduce<Record<string, number>>((acc, e) => {
          acc[e.event] = (acc[e.event] ?? 0) + 1;
          return acc;
        }, {});
      } catch (err) {
        deliveryError = err instanceof Error ? err.message : 'Brevo events unavailable';
      }
    }
    res.json({ campaign, local, delivery, deliveryError });
  }),
);

/** GET /api/unsubscribe?token=... — real, working opt-out for the footer link. */
systemRouter.get(
  '/unsubscribe',
  h(async (req, res) => {
    const { token } = parse(z.object({ token: z.string().min(1) }), req.query);
    const contact = await prisma.contact.findUnique({ where: { unsubToken: token } });
    if (contact && contact.status !== 'UNSUBSCRIBED') {
      await prisma.contact.update({ where: { id: contact.id }, data: { status: 'UNSUBSCRIBED' } });
      await prisma.emailEvent.create({
        data: { contactId: contact.id, email: contact.email, type: 'unsubscribed' },
      });
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html><meta charset="utf-8"><title>Unsubscribed</title>
<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:480px;margin:15vh auto;text-align:center;color:#111827">
  <h1 style="font-size:20px;margin:0 0 8px">${contact ? 'You have been unsubscribed' : 'Link not recognised'}</h1>
  <p style="color:#6b7280;font-size:14px;margin:0">${
    contact
      ? `${escapeHtml(contact.email)} will no longer receive marketing email from ${escapeHtml(env.senderName)}.`
      : 'This unsubscribe link is invalid or has already been used.'
  }</p>
</div>`);
  }),
);

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
