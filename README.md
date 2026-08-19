# TriSparc Mail

Local-only email marketing dashboard for TriSparc Digital Solutions, sending through the Brevo API.
Runs entirely on your machine — nothing is deployed, nothing is uploaded except the emails you send.

**New here? Read [GUIDE.md](GUIDE.md)** — how to actually use the app, day to day.

## Run it

```bash
npm install
cp .env.example .env     # then fill in BREVO_API_KEY and BREVO_REPLY_TO
npm run dev
```

- Frontend → http://localhost:5173
- Backend  → http://localhost:3001

`npm run dev` syncs the SQLite schema first, then starts both processes. To load demo
contacts, lists, tags and templates: `npm run db:seed`.

## Sender model

| Header | Value | Needs a mailbox? |
|---|---|---|
| `From` | `BREVO_SENDER_NAME <BREVO_SENDER_EMAIL>` on your authenticated domain | No |
| `Reply-To` | `BREVO_REPLY_TO` — your real inbox | Yes |

Recipients see the TriSparc address; replies land in your actual inbox.

## Security

The Brevo API key lives only in the backend `.env` (gitignored) and is read only by
`server/src/services/brevo/client.ts`. It is never sent to React, never returned by an
endpoint, and never logged. There is deliberately no `VITE_BREVO_*` variable.

Campaign HTML is rendered in a `sandbox=""` iframe, so email content cannot execute
script against the dashboard.

## How bulk sending works

Personalization is rendered server-side (`server/src/lib/personalize.ts`), then shipped as
Brevo `messageVersions` — one version per recipient, 200 recipients per HTTP request.
A 500-recipient campaign is 3 API calls, not 500.

Supported syntax: `{{FIRSTNAME}}` and `{{FIRSTNAME | default: "there"}}`.
Available tokens: FIRSTNAME, LASTNAME, FULLNAME, EMAIL, COMPANY, INDUSTRY, PHONE,
WEBSITE, CITY, COUNTRY, UNSUBSCRIBE_URL, plus any custom attribute imported from CSV.

## Compliance

Every marketing email carries sender identity, a valid Reply-To, and an unsubscribe link.
If your HTML has no `{{UNSUBSCRIBE_URL}}`, a compliant footer is appended automatically.
`GET /api/unsubscribe?token=…` marks the contact UNSUBSCRIBED in the local database, and
unsubscribed contacts are excluded when a campaign audience is built *and* re-checked at
send time.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Schema sync + backend + frontend |
| `npm run db:seed` | Load demo data |
| `npm run db:studio` | Browse the SQLite database |
| `npm run typecheck` | TypeScript, both workspaces |
| `npm run lint` | ESLint |
| `npm run build` | Production build of both |
| `npx tsx server/src/lib/personalize.test.ts` | Self-check for personalization + compliance |

## Testing sends without hitting Brevo

Set `BREVO_API_BASE` to a local mock endpoint to dry-run the whole send path:

```bash
BREVO_API_BASE=http://localhost:4599/v3 npm run dev:server
```

## Layout

```
prisma/schema.prisma      Contact, List, Tag, Campaign, CampaignRecipient, Template, EmailEvent
server/src/services/brevo Brevo client, email (batching), contacts — all API access lives here
server/src/lib            personalization, compliance/footer, sender resolution
server/src/routes         contacts, lists, templates, campaigns, email, system
web/src/pages             Dashboard, Contacts, Lists, Campaigns, Templates, Compose, Analytics, Settings
web/src/components        Composer, BlockEditor, EmailPreview, ImportWizard, ContactDialog
samples/                  500-row sample CSV for the import wizard
```
