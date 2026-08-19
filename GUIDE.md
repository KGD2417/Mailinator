# How to use TriSparc Mail

## 0. Before your first send — fix Brevo

Brevo is currently refusing this computer. Your API key is fine (you have already sent
7 emails through it); the problem is Brevo's **authorised IP** feature. Home internet
rotates your IP address, so an allow-list entry goes stale within hours.

Go to https://app.brevo.com/security/authorised_ips and **turn the IP restriction off**.
Allow-listing today's address will just break again tomorrow.

Then check the Dashboard — the amber banner disappears when it is working.

## 1. The mental model

Four things, in this order. You cannot skip one.

```
Contacts  →  List  →  Campaign  →  Send
(who)        (group)   (what)       (do it)
```

- A **contact** is one person with an email and attributes (company, industry, city…).
- A **list** is a named group. Campaigns send to lists, never to "all contacts".
- A **tag** is a cross-cutting label (HOT_LEAD, GYM). Use it to slice inside a list.
- A **campaign** is one email + one audience + its send results.
- A **template** is reusable email content with no audience attached.

Rule of thumb: **lists = who they are, tags = how warm they are.**

## 2. Get your leads in

**Contacts → Import CSV.** Five steps, it walks you through them.

Your CSV needs a header row and an email column. Everything else is optional.
Column names are auto-detected — `First Name`, `firstname`, `fname` all map to FIRSTNAME.

```csv
First Name,Last Name,Email,Company,Industry,Phone,City
Rahul,Sharma,rahul@abcfitness.in,ABC Fitness,Fitness,+91 90000 00000,Mumbai
```

Step 4 shows **Valid / Invalid / Duplicate** before anything is written. Bad emails are
rejected, not silently accepted — a bounced address hurts your sending reputation.

Any column you do not map is kept as a **custom attribute** and stays usable in
personalization. Import a `Lead Source` column and `{{LEAD_SOURCE}}` works in your email.

On that same step, tick the lists to add everyone to. Do it here — it saves a bulk edit later.

There is a 500-row sample at `samples/sample-leads-500.csv` if you want to practise.

## 3. Organise

**Lists page** — create the groups you actually sell to:

```
Gyms · Restaurants · Startups · Local Businesses · Existing Clients
```

**Tags** — how warm, and what they want:

```
HOT_LEAD · WARM_LEAD · COLD_LEAD · WEBSITE · APP · UI_UX · FOLLOW_UP
```

To re-file people later: **Contacts → tick the checkboxes → Bulk action** dropdown.
Add a tag, move to a list, mark unsubscribed, delete — all in one go.

## 4. Write the email

**Compose.** The page is numbered 1-2-3.

**1 — Name and Reply-To.** The campaign name is internal, recipients never see it.
From is locked to your authenticated domain. Reply-To is where replies land.

**2 — Recipients.** Click list chips to include them. The count updates live and already
excludes anyone unsubscribed.

**3 — Write it.** Two modes:

- **Visual** — stack blocks (heading, paragraph, button, image, columns, footer). Reliable
  table-based HTML, safe in Outlook. Start here.
- **HTML** — paste your own. Switching *to* Visual rebuilds from blocks and will replace
  hand-written HTML, so it asks first.

### Personalization

```
{{FIRSTNAME}}                      Rahul
{{FIRSTNAME | default: "there"}}   Rahul, or "there" if the field is empty
{{COMPANY}} {{INDUSTRY}} {{CITY}}  and any custom attribute from your CSV
```

**Always use a fallback on anything that might be blank.** `Hi {{FIRSTNAME}},` becomes
`Hi ,` for a contact with no first name. `{{FIRSTNAME | default: "there"}}` never does.

A working outreach body:

```
Hi {{FIRSTNAME | default: "there"}},

We noticed {{COMPANY | default: "your business"}} is growing in the
{{INDUSTRY | default: "local"}} space.

At TriSparc we build modern websites and mobile apps for businesses like yours.
Would you be open to a short call this week?
```

### Preview it as a real person

Dropdown at the top of the preview panel → pick an actual contact. The preview renders
with **their** data, through the same code that sends. What you see is what they get.
Toggle desktop/mobile with the icons.

## 5. Test before you send

**Send test** in the composer toolbar. One address, subject prefixed `[TEST]`, your
campaign audience is not touched.

Check in your inbox:
- Did the personalization fill in, or is there a stray `{{TOKEN}}`?
- Does it look right on your phone?
- Does the unsubscribe link at the bottom work?
- **Reply to it** — does the reply reach you? This is the one people skip.

## 6. Send

**Send campaign** → confirmation screen showing sender, reply-to, recipient count and
subject → **Send campaign** again.

You are then on the campaign page with a live progress bar: successful / failed /
remaining. Clicking twice cannot double-send — the second click is rejected.

Recipients go out in batches of 200 per API call, so 1,284 contacts is 7 requests.
Leave the tab open if you like, but the send continues either way.

## 7. After

**Campaigns** — every send, with counts and status.
Click one for the recipient list, per-address results, and the exact email that went out.

**Analytics** — pick a campaign for sent/failed/success rate, plus Brevo's delivery
events (delivered, opened, clicked, bounced) once they come through, usually a few minutes.

**Reuse:** *Duplicate* on a campaign copies content and audience into a fresh draft.
Or *Save as template* while composing, then Templates → **Use** next time.

## Everyday recipes

**Cold outreach to a vertical**
Contacts → filter by list `Gyms` → tick all → Bulk action → add tag `COLD_LEAD`.
Compose → recipients: `Gyms` → write with `{{COMPANY}}` → test → send.

**Follow up with non-responders**
Open the campaign → recipient list → note who replied → tag the rest `FOLLOW_UP`.
Compose → recipients: tag `FOLLOW_UP` → shorter email → send.

**Someone asks to be removed**
Contacts → search their email → Edit → status `Unsubscribed`. They are excluded from
every future campaign automatically. (The unsubscribe link in the footer does this on
its own — this is just the manual route.)

## Rules the app enforces for you

- Unsubscribed and bounced contacts are excluded when the audience is built, **and**
  re-checked at the moment of sending.
- Every marketing email gets an unsubscribe link. If your HTML has none, a compliant
  footer is appended automatically.
- Invalid email addresses are rejected at import, never stored.
- A campaign cannot be sent twice.

## Sending well

- **Warm up.** You have sent 7 emails from this domain. Do not jump to 1,000 tomorrow —
  a few dozen a day for the first week, then scale. Sudden volume from a new domain
  lands in spam.
- **Test list first.** Send to 20 before 500.
- **Reply-To must be a mailbox you read.** Currently `contact@trisparc.co` — if that has
  no inbox, every reply is lost. Point it at your real address.
- Keep subject lines under ~60 characters.
- Real, specific first sentences beat clever ones. `{{COMPANY}}` in the subject helps.

## When something breaks

| Symptom | Cause | Fix |
|---|---|---|
| Amber banner, "unrecognised IP" | Brevo IP allow-list vs your rotating home IP | Turn the restriction off in Brevo |
| `EADDRINUSE :3001` | An old server is still running | `lsof -ti :3001 -ti :5173 \| xargs kill -9` |
| `{{FIRSTNAME}}` in the delivered email | Typo, or a token the app does not know | Check spelling; only the listed tokens and your CSV columns exist |
| `Hi ,` in the delivered email | Empty field, no fallback | `{{FIRSTNAME \| default: "there"}}` |
| Campaign shows all failed | Brevo rejected the request | Open the campaign, read the error on any recipient row |
| Recipients count is lower than the list | Unsubscribed/bounced excluded | Working as intended |
