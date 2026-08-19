/**
 * Development seed data. All companies and people here are fictional.
 * Run with: npm run db:seed
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const LISTS = [
  'TriSparc Leads', 'Website Leads', 'App Development Leads', 'Local Businesses',
  'Gyms', 'Restaurants', 'Startups', 'Existing Clients', 'Cold Outreach', 'Warm Leads',
];

const TAGS: [string, string][] = [
  ['HOT_LEAD', 'red'], ['WARM_LEAD', 'amber'], ['COLD_LEAD', 'sky'],
  ['WEBSITE', 'violet'], ['APP', 'indigo'], ['UI_UX', 'pink'],
  ['STARTUP', 'emerald'], ['GYM', 'orange'], ['RESTAURANT', 'rose'], ['FOLLOW_UP', 'slate'],
];

const CONTACTS = [
  { email: 'rahul.sharma@abcfitness.example', firstName: 'Rahul', lastName: 'Sharma', company: 'ABC Fitness', industry: 'Fitness', phone: '+91 90000 10001', website: 'abcfitness.example', city: 'Mumbai', country: 'India', lists: ['Gyms', 'Warm Leads'], tags: ['WARM_LEAD', 'GYM', 'WEBSITE'] },
  { email: 'priya.mehta@xyzfoods.example', firstName: 'Priya', lastName: 'Mehta', company: 'XYZ Foods', industry: 'Food & Beverage', phone: '+91 90000 10002', website: 'xyzfoods.example', city: 'Pune', country: 'India', lists: ['Restaurants', 'Local Businesses'], tags: ['HOT_LEAD', 'RESTAURANT', 'APP'] },
  { email: 'amit.shah@mumbaistartuphub.example', firstName: 'Amit', lastName: 'Shah', company: 'Mumbai Startup Hub', industry: 'Technology', phone: '+91 90000 10003', website: 'mumbaistartuphub.example', city: 'Mumbai', country: 'India', lists: ['Startups', 'TriSparc Leads'], tags: ['HOT_LEAD', 'STARTUP', 'UI_UX'] },
  { email: 'neha.patel@demotechnologies.example', firstName: 'Neha', lastName: 'Patel', company: 'Demo Technologies', industry: 'Software', phone: '+91 90000 10004', website: 'demotechnologies.example', city: 'Ahmedabad', country: 'India', lists: ['Existing Clients'], tags: ['WEBSITE', 'APP'] },
  { email: 'karan.iyer@sunrisecafe.example', firstName: 'Karan', lastName: 'Iyer', company: 'Sunrise Cafe', industry: 'Food & Beverage', phone: '+91 90000 10005', website: 'sunrisecafe.example', city: 'Bengaluru', country: 'India', lists: ['Restaurants', 'Cold Outreach'], tags: ['COLD_LEAD', 'RESTAURANT'] },
  { email: 'sneha.rao@peakperformance.example', firstName: 'Sneha', lastName: 'Rao', company: 'Peak Performance Gym', industry: 'Fitness', phone: '+91 90000 10006', website: 'peakperformance.example', city: 'Hyderabad', country: 'India', lists: ['Gyms', 'Cold Outreach'], tags: ['COLD_LEAD', 'GYM', 'FOLLOW_UP'] },
  { email: 'vikram.desai@northwindretail.example', firstName: 'Vikram', lastName: 'Desai', company: 'Northwind Retail', industry: 'Retail', phone: '+91 90000 10007', website: 'northwindretail.example', city: 'Surat', country: 'India', lists: ['Local Businesses', 'Website Leads'], tags: ['WARM_LEAD', 'WEBSITE'] },
  { email: 'ananya.gupta@brightpathedu.example', firstName: 'Ananya', lastName: 'Gupta', company: 'BrightPath Education', industry: 'Education', phone: '+91 90000 10008', website: 'brightpathedu.example', city: 'Delhi', country: 'India', lists: ['App Development Leads'], tags: ['WARM_LEAD', 'APP', 'UI_UX'] },
  { email: 'rohit.nair@urbanlogistics.example', firstName: 'Rohit', lastName: 'Nair', company: 'Urban Logistics Co', industry: 'Logistics', phone: '+91 90000 10009', website: 'urbanlogistics.example', city: 'Chennai', country: 'India', lists: ['Cold Outreach'], tags: ['COLD_LEAD'] },
  { email: 'meera.joshi@lotuswellness.example', firstName: 'Meera', lastName: 'Joshi', company: 'Lotus Wellness', industry: 'Healthcare', phone: '+91 90000 10010', website: 'lotuswellness.example', city: 'Jaipur', country: 'India', lists: ['Warm Leads', 'Website Leads'], tags: ['WARM_LEAD', 'WEBSITE', 'FOLLOW_UP'] },
];

const OUTREACH_HTML = `<h1 style="font-size:22px;margin:0 0 16px;font-weight:600">Hi {{FIRSTNAME | default: "there"}},</h1>
<p style="margin:0 0 16px">We noticed that <strong>{{COMPANY | default: "your business"}}</strong> is growing in the {{INDUSTRY | default: "local"}} space{{CITY | default: ""}}.</p>
<p style="margin:0 0 16px">At TriSparc we build modern websites and mobile applications for businesses like yours &mdash; fast, well designed, and built to convert.</p>
<p style="margin:0 0 24px">Would you be open to a short call this week?</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#111827;border-radius:8px">
  <a href="https://trisparc.co" style="display:inline-block;padding:12px 22px;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px">Book a call</a>
</td></tr></table>
<p style="margin:24px 0 0;color:#6b7280">&mdash; The TriSparc team</p>`;

const FOLLOWUP_HTML = `<h1 style="font-size:22px;margin:0 0 16px;font-weight:600">Quick follow-up, {{FIRSTNAME | default: "there"}}</h1>
<p style="margin:0 0 16px">Just circling back on my note about a new website for {{COMPANY | default: "your business"}}.</p>
<p style="margin:0 0 16px">Happy to send over a couple of concepts &mdash; no cost, no obligation.</p>
<p style="margin:24px 0 0;color:#6b7280">&mdash; The TriSparc team</p>`;

async function main() {
  const lists = new Map<string, string>();
  for (const name of LISTS) {
    const l = await prisma.list.upsert({ where: { name }, update: {}, create: { name } });
    lists.set(name, l.id);
  }

  const tags = new Map<string, string>();
  for (const [name, color] of TAGS) {
    const t = await prisma.tag.upsert({ where: { name }, update: { color }, create: { name, color } });
    tags.set(name, t.id);
  }

  for (const c of CONTACTS) {
    const { lists: ls, tags: ts, ...data } = c;
    const contact = await prisma.contact.upsert({ where: { email: data.email }, update: data, create: data });
    await prisma.contactList.deleteMany({ where: { contactId: contact.id } });
    await prisma.contactList.createMany({
      data: ls.map((n) => ({ contactId: contact.id, listId: lists.get(n)! })),
    });
    await prisma.contactTag.deleteMany({ where: { contactId: contact.id } });
    await prisma.contactTag.createMany({
      data: ts.map((n) => ({ contactId: contact.id, tagId: tags.get(n)! })),
    });
  }

  for (const t of [
    {
      name: 'Cold outreach — Website',
      description: 'First-touch email offering a modern website build.',
      subject: "Let's build something great for {{COMPANY | default: \"your business\"}}",
      previewText: 'A modern website, built for {{INDUSTRY | default: "your industry"}}',
      htmlContent: OUTREACH_HTML,
    },
    {
      name: 'Follow-up — No reply',
      description: 'Short nudge for leads who did not reply to the first email.',
      subject: 'Following up, {{FIRSTNAME | default: "there"}}',
      previewText: 'Two concepts, no cost',
      htmlContent: FOLLOWUP_HTML,
    },
  ]) {
    const existing = await prisma.template.findFirst({ where: { name: t.name } });
    if (existing) await prisma.template.update({ where: { id: existing.id }, data: t });
    else await prisma.template.create({ data: t });
  }

  console.log(
    `Seeded ${LISTS.length} lists, ${TAGS.length} tags, ${CONTACTS.length} contacts, 2 templates.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
