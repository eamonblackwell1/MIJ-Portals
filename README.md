# Married in Japan Client Portal

Client portal rendered live from the Married in Japan Notion workspace. Next.js on Vercel. Notion is the only datastore. The portal makes exactly one kind of write: a couple answering a Decision on the Decisions tab (see below). Everything else is read-only.

See `docs/notion-sync-plan.md` for the architecture and `docs/mij-client-portal-brief.md` for the original brief.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in NOTION_TOKEN and PORTAL_SECRET
npm run dev
```

Open `http://localhost:3000/p/<portal-slug>`.

## Environment variables

| Name | Purpose |
|---|---|
| `NOTION_TOKEN` | Internal integration token for "MIJ Automation" (starts `ntn_`). Server only. |
| `PORTAL_SECRET` | Long random string used to sign session cookies. Server only. |
| `NOTION_WRITE_TOKEN` | Optional. Token of an integration with the "Update content" capability, shared with **Portal Items only**. Used solely when a couple answers a Decision. When unset, the answer is written with `NOTION_TOKEN`. |

Set them on the Vercel project. No other configuration is needed.

Both the **Portal Items** and **Portal Options** databases must be shared with the `NOTION_TOKEN` integration (Notion: database page → "..." → Connections). Until they are, the Decisions and Updates tabs render empty and the server log shows `Portal Items query failed: object_not_found`.

## Provision a client (no code, no deploy)

On the client's row in the Notion **Client Database**:

1. `Portal Slug`: a random lowercase string, 8 to 12 characters, letters and numbers only. Never a name. Generate one with `node -e 'console.log(require("crypto").randomBytes(8).toString("base64url").replace(/[-_]/g,"").toLowerCase().slice(0,10))'`.
2. `Portal Password`: the password the couple will type.
3. `Portal Enabled`: tick it.
4. Optional: `Portal Hidden Tabs`, `Portal Budget Note`.

Send the couple `https://<domain>/p/<slug>` and the password. Untick `Portal Enabled` to switch the portal off.

## Where each tab reads from

| Tab | Notion source | Fields shown |
|---|---|---|
| Header | Client Database | Client Name, Ceremony Location, Travel Dates (or Ceremony Date), # of Guests, Currency |
| Overview timeline | Client Database `Status` | Position in the status pipeline |
| Day by Day | Wedding Week (Client relation) | Title, Date, Description. Run sheet from Wedding Day (Start, Block, Description, Location, Point Person) |
| Decisions ("Choices we need you to make") | Portal Items, Couple relation, Type = Decision, Status Live or Answered | Title, Category, Summary, Our recommendation, Decide by, Attachments, Options (via the item's Options relation: Option name, Price as "50,000 yen", What's included, Notes, Link, Images, Availability, Sort order), Couple's choice, Couple's comment, Responded on |
| Tasks ("Things we need from you") | MIJ Tasks, Triaged + Client Visible. Owner = Client rows are the couple's own tasks; the rest are "What we are working on" / "Completed" | Task, Priority, Due Date, Status, Owner |
| Updates ("Answers and information from us") | Portal Items, Couple relation, Type = Update, Status Live or Answered, newest first | Title, Category, Their question, Summary, Attachments |
| Master Plan | Wedding Checklist (Client relation) | Item, Category, Timeline, Due Date, Status, "Your action" tag when Waiting on = Client |
| Budget | Budget Items (Client relation) + Client `Budget`, `Planning Fee`, `Currency` | Item, Category, Estimate, Actual, Status, Vendor, Notes |
| Documents | Client Documents (Client relation) | Name, Type, File or Link, Notes |

Anything not listed here (Wedding Week Events / Tasks / Decisions Needed / Travel & Logistics, Checklist Notes / Last chased / Venue deadline / Applies to / To delete, MIJ Tasks Notes, Portal Items Checklist item / Related task / Nudge sent / Couple) is internal and never rendered.

## Decisions: how the write-back works

Portal Items with `Status = Live` show under "Decisions needed". The couple picks one option (radio), optionally writes a comment, and submits; either alone is enough. The browser POSTs to `/api/respond`, which, after checking the session cookie and re-reading the item fresh from Notion, verifies that the item's `Couple` is the signed-in client, that `Type = Decision`, that `Status` is Live or Answered (Closed is refused with 409), and that the chosen option is in the item's `Options` relation and points back at the item. It then writes exactly four fields: `Couple's choice`, `Couple's comment`, `Responded on` (today, Japan date) and `Status = Answered`, and clears the couple's 30-second cache. The item moves to "Decided" at once; "Change answer" repeats the same write. Set `Status = Closed` in Notion to freeze an answer and remove the item from the portal.

Portal Options is never queried as a database. Option pages are fetched one by one through each item's `Options` relation, and an option is dropped unless its `Decision` relation points back at that item, so one couple's options can never reach another's portal.

## Files

Notion-hosted file URLs expire after about an hour, so none are ever placed in the cached payload. Client Documents go through `/api/doc/<id>`; Portal Item attachments and Portal Option images go through `/api/file/<pageId>?i=<n>`. Both check the session cookie, confirm the page belongs to the signed-in couple (for `/api/file`, the page must be in the couple's own cached payload, which already excludes Closed items and other couples), fetch a fresh signed URL and redirect with `Cache-Control: no-store`. `/api/file` reads the page through a 30-second per-page cache so a photo-heavy decision does not cost one Notion call per image per view. External links (Google Drive etc.) pass through unchanged.

Data is cached per client for 30 seconds (a Decision answer clears it immediately). Rows with `Hide from Portal` ticked are skipped. Checklist rows with `Status = N/A` or `To delete` ticked are skipped. MIJ Tasks rows need `Triaged` and `Client Visible` ticked. Checklist rows also need `Client Visible` ticked (governed by `CHECKLIST_VISIBLE_DEFAULT` in `lib/notion/ids.js`, `false` since the Oct 2026 backfill; `true` would show every row regardless). Clients whose name starts with `TEMPLATE` are never served: the page 404s, the file route 404s and the respond route 401s.

## Debug

```bash
npm run notion:dump -- <portal-slug>            # full mapped payload
npm run notion:dump -- <portal-slug> budget     # one section
```
