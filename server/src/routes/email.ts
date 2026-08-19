import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { h, HttpError, parse } from '../lib/http.js';
import { contactVars, render, STANDARD_VARIABLES } from '../lib/personalize.js';
import { ensureCompliance, htmlToText, unsubscribeUrl, wrapEmail } from '../lib/compliance.js';
import { resolveReplyTo, resolveSender } from '../lib/sender.js';
import { sendEmail } from '../services/brevo/email.js';

export const emailRouter = Router();

const content = z.object({
  subject: z.string().trim().min(1, 'subject is required').max(300),
  previewText: z.string().trim().max(300).optional().nullable(),
  htmlContent: z.string().min(1, 'email content is required'),
  textContent: z.string().optional().nullable(),
  fromName: z.string().trim().max(120).optional(),
  fromEmail: z.string().trim().email().optional(),
  replyTo: z.union([z.string().trim().email(), z.literal('')]).optional().nullable(),
});

/** Preview-contact lookup shared by /preview and /test. */
async function varsFor(contactId?: string | null) {
  if (!contactId) {
    return {
      FIRSTNAME: 'Rahul', LASTNAME: 'Sharma', FULLNAME: 'Rahul Sharma',
      EMAIL: 'rahul@example.com', COMPANY: 'ABC Fitness', INDUSTRY: 'Fitness',
      PHONE: '+91 90000 00000', WEBSITE: 'abcfitness.example', CITY: 'Mumbai', COUNTRY: 'India',
      UNSUBSCRIBE_URL: '#unsubscribe-preview',
    };
  }
  const c = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!c) throw new HttpError(404, 'Preview contact not found');
  return contactVars(c, { UNSUBSCRIBE_URL: unsubscribeUrl(c.unsubToken) });
}

/** POST /api/email/preview — render personalization exactly as it will send. */
emailRouter.post(
  '/preview',
  h(async (req, res) => {
    const body = parse(
      content.partial({ subject: true, htmlContent: true }).extend({ contactId: z.string().optional().nullable() }),
      req.body,
    );
    const sender = resolveSender(body);
    const vars = await varsFor(body.contactId);
    const html = wrapEmail(ensureCompliance(body.htmlContent ?? '', sender.name!, sender.email));
    res.json({
      from: `${sender.name} <${sender.email}>`,
      replyTo: resolveReplyTo(body)?.email ?? null,
      subject: render(body.subject ?? '', vars),
      previewText: render(body.previewText ?? '', vars),
      html: render(html, vars),
      text: render(body.textContent?.trim() || htmlToText(html), vars),
      variables: STANDARD_VARIABLES,
    });
  }),
);

/**
 * POST /api/email/test — sends to exactly ONE address. Never touches the
 * campaign recipient list.
 */
emailRouter.post(
  '/test',
  h(async (req, res) => {
    const body = parse(
      content.extend({
        to: z.string().trim().toLowerCase().email('enter a valid test address'),
        contactId: z.string().optional().nullable(),
      }),
      req.body,
    );
    const sender = resolveSender(body);
    const replyTo = resolveReplyTo(body);
    const vars = await varsFor(body.contactId);
    const html = wrapEmail(ensureCompliance(body.htmlContent, sender.name!, sender.email));

    const result = await sendEmail({
      sender,
      replyTo,
      to: [{ email: body.to }],
      subject: `[TEST] ${render(body.subject, vars)}`,
      htmlContent: render(html, vars),
      textContent: render(body.textContent?.trim() || htmlToText(html), vars),
      tags: ['trisparc-test'],
    });

    await prisma.emailEvent.create({
      data: { email: body.to, type: 'test', messageId: result.messageId ?? null },
    });
    res.json({ ok: true, messageId: result.messageId, sentTo: body.to });
  }),
);

/** POST /api/email/send — one-off personalized email to specific contacts. */
emailRouter.post(
  '/send',
  h(async (req, res) => {
    const body = parse(content.extend({ contactIds: z.array(z.string()).min(1) }), req.body);
    const sender = resolveSender(body);
    const replyTo = resolveReplyTo(body);
    const contacts = await prisma.contact.findMany({
      where: { id: { in: body.contactIds }, status: 'SUBSCRIBED' },
    });
    if (!contacts.length) throw new HttpError(400, 'No subscribed contacts in that selection');

    const html = wrapEmail(ensureCompliance(body.htmlContent, sender.name!, sender.email));
    const results: { email: string; ok: boolean; messageId?: string; error?: string }[] = [];

    for (const c of contacts) {
      const vars = contactVars(c, { UNSUBSCRIBE_URL: unsubscribeUrl(c.unsubToken) });
      try {
        const r = await sendEmail({
          sender,
          replyTo,
          to: [{ email: c.email, name: [c.firstName, c.lastName].filter(Boolean).join(' ') || undefined }],
          subject: render(body.subject, vars),
          htmlContent: render(html, vars),
          textContent: render(body.textContent?.trim() || htmlToText(html), vars),
          tags: ['trisparc-direct'],
        });
        results.push({ email: c.email, ok: true, messageId: r.messageId });
        await prisma.emailEvent.create({
          data: { contactId: c.id, email: c.email, type: 'sent', messageId: r.messageId ?? null },
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Send failed';
        results.push({ email: c.email, ok: false, error: message });
        await prisma.emailEvent.create({
          data: { contactId: c.id, email: c.email, type: 'failed', detail: message.slice(0, 500) },
        });
      }
    }
    res.json({ sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results });
  }),
);
