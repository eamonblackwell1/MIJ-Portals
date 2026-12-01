// Portal Items (Decisions and Updates tabs) and the portal's only write-back.
//
// Read rules, in order of importance:
//   1. Portal Items are queried with Couple = this client AND Status in
//      (Live, Answered). Nothing else leaves Notion.
//   2. Portal Options is never queried as a database. Option pages are
//      retrieved one at a time through each item's Options relation, and an
//      option is dropped if its Decision relation does not point back at the
//      item. One couple's options therefore cannot appear on another's portal.
//   3. Only whitelisted fields reach the browser. Checklist item, Related
//      task, Nudge sent, Created (raw) and Couple are never copied.
//   4. Notion-hosted file URLs expire after about an hour, so they are never
//      part of the cached payload. Attachments and option images are served
//      through /api/file/<pageId>?i=<n>, which resolves a fresh URL per request.

import { getNotion, getNotionWriter } from "./client.js";
import { DS, PORTAL_ITEM_VISIBLE_STATUSES } from "./ids.js";
import * as P from "./props.js";
import { fmtLong, fmtYen, todayInTokyo } from "./format.js";

const COMMENT_MAX_CHARS = 2000; // Notion rich_text segment limit

// Notion-side filter, mirrored by itemVisible() below.
export function portalItemsQueryFilter(clientPageId) {
  return {
    and: [
      { property: "Couple", relation: { contains: clientPageId } },
      { or: PORTAL_ITEM_VISIBLE_STATUSES.map(name => ({ property: "Status", status: { equals: name } })) },
    ],
  };
}

export const portalItemsSorts = [{ timestamp: "created_time", direction: "descending" }];

export function normalizeId(id) {
  return String(id ?? "").replace(/-/g, "").toLowerCase();
}

function sameId(a, b) {
  return normalizeId(a) === normalizeId(b);
}

function itemVisible(page, clientPageId) {
  if (!P.relationIds(page, "Couple").some(id => sameId(id, clientPageId))) return false;
  return PORTAL_ITEM_VISIBLE_STATUSES.includes(P.select(page, "Status"));
}

// Files on a page as the browser sees them. External URLs (Google Drive etc.)
// are stable and pass through. Notion-hosted files get a portal URL that
// resolves to a fresh signed link on each request.
function fileRefs(page, propName, pageId) {
  return P.files(page, propName)
    .map((f, i) => ({
      name: f.name || `File ${i + 1}`,
      href: f.kind === "external" ? f.url : `/api/file/${normalizeId(pageId)}?i=${i}`,
      external: f.kind === "external",
    }))
    .filter(f => f.href);
}

function mapOption(page, itemId) {
  // Integrity check: the option must point back at the item that listed it.
  if (!P.relationIds(page, "Decision").some(id => sameId(id, itemId))) return null;
  const price = P.number(page, "Price");
  const name = P.text(page, "Option name");
  if (!name) return null;
  return {
    id: normalizeId(page.id),
    name,
    price,
    priceLabel: fmtYen(price),
    included: P.text(page, "What's included"),
    notes: P.text(page, "Notes"),
    link: P.text(page, "Link"),
    availability: P.text(page, "Availability"),
    sortOrder: P.number(page, "Sort order"),
    images: fileRefs(page, "Images", page.id),
  };
}

function sortOptions(a, b) {
  const ao = a.sortOrder ?? Number.POSITIVE_INFINITY;
  const bo = b.sortOrder ?? Number.POSITIVE_INFINITY;
  if (ao !== bo) return ao - bo;
  return a.name.localeCompare(b.name);
}

// Decisions needed: Decide by ascending, no Decide by last.
function sortDecisions(a, b) {
  if (a.status !== b.status) return a.status === "live" ? -1 : 1;
  if (a.status === "live") {
    if (a.decideBy && b.decideBy && a.decideBy !== b.decideBy) return a.decideBy < b.decideBy ? -1 : 1;
    if (!!a.decideBy !== !!b.decideBy) return a.decideBy ? -1 : 1;
  } else if (a.respondedOn !== b.respondedOn) {
    // Decided: most recently answered first.
    return (b.respondedOn ?? "") < (a.respondedOn ?? "") ? -1 : 1;
  }
  return (b.created ?? "") < (a.created ?? "") ? -1 : 1;
}

function defaultRetrievePage(pageId) {
  return getNotion().pages.retrieve({ page_id: pageId });
}

// Fetches option pages by ID (never by querying Portal Options) and maps the
// items into the two tab payloads. `retrievePage` is injectable for tests.
export async function mapPortalItems(rows, clientPageId, retrievePage = defaultRetrievePage) {
  const items = rows.filter(page => itemVisible(page, clientPageId));

  // Resolve every referenced option once.
  const optionIds = new Set();
  for (const page of items) {
    if (P.select(page, "Type") !== "Decision") continue;
    for (const id of P.relationIds(page, "Options")) optionIds.add(id);
  }
  const optionPages = new Map();
  await Promise.all([...optionIds].map(async id => {
    try {
      const page = await retrievePage(id);
      if (!page?.archived && !page?.in_trash) optionPages.set(normalizeId(id), page);
    } catch (err) {
      // A deleted or unshared option simply does not render.
      console.warn("Portal option unavailable:", id, err?.code ?? err?.message);
    }
  }));

  const decisions = [];
  const updates = [];
  for (const page of items) {
    const type = P.select(page, "Type");
    const status = P.select(page, "Status");
    const title = P.text(page, "Title");
    if (!title) continue;
    const created = page.created_time ?? null;
    const base = {
      id: normalizeId(page.id),
      title,
      category: P.select(page, "Category"),
      summary: P.text(page, "Summary"),
      attachments: fileRefs(page, "Attachments", page.id),
      created,
      createdLabel: created ? fmtLong(created.slice(0, 10)) : "",
    };

    if (type === "Decision") {
      const decideBy = P.date(page, "Decide by");
      const respondedOn = P.date(page, "Responded on");
      const options = P.relationIds(page, "Options")
        .map(id => optionPages.get(normalizeId(id)))
        .filter(Boolean)
        .map(op => mapOption(op, page.id))
        .filter(Boolean)
        .sort(sortOptions);
      const choiceId = normalizeId(P.relationIds(page, "Couple's choice")[0] ?? "");
      decisions.push({
        ...base,
        status: status === "Answered" ? "answered" : "live",
        recommendation: P.text(page, "Our recommendation"),
        decideBy: decideBy?.start ?? null,
        decideByLabel: decideBy?.start ? fmtLong(decideBy.start) : "",
        options,
        // Only a choice that is still one of the item's options is shown.
        choiceId: options.some(o => o.id === choiceId) ? choiceId : null,
        comment: P.text(page, "Couple's comment"),
        respondedOn: respondedOn?.start ?? null,
        respondedOnLabel: respondedOn?.start ? fmtLong(respondedOn.start) : "",
      });
    } else if (type === "Update") {
      updates.push({
        ...base,
        question: P.text(page, "Their question"),
      });
    }
  }

  decisions.sort(sortDecisions);
  // rows arrive newest first (portalItemsSorts); keep that order for updates.
  return { decisions, updates };
}

// ---------- Files ----------

// Files are resolved from the requested page alone, never from the couple's
// full portal payload. Rebuilding the payload here (one Notion call per option)
// for every image request is what exhausted the shared Notion rate limit on
// 2026-11-30: a decision with 25 option images fired ~600 calls at once.
// The ownership rules below are the same ones mapPortalItems applies, so a page
// serves files here exactly when it would appear on the couple's portal.

// Portal Items / Portal Options parents, as data source ID and database ID
// (the API reports either, depending on version).
const ITEM_PARENTS = [DS.portalItems, "e6275cff8384431ab1a10faaef96832f"];
const OPTION_PARENTS = [DS.portalOptions, "20e0410b9d7343f0b1d798a59fc8b969"];

function parentIn(page, ids) {
  const p = page?.parent ?? {};
  return [p.data_source_id, p.database_id].filter(Boolean).some(id => ids.some(x => sameId(x, id)));
}

function live(page) {
  return !!page && !page.archived && !page.in_trash;
}

// An item that renders on this couple's Decisions or Updates tab.
function itemShown(page, clientPageId) {
  return live(page)
    && parentIn(page, ITEM_PARENTS)
    && itemVisible(page, clientPageId)
    && !!P.text(page, "Title")
    && ["Decision", "Update"].includes(P.select(page, "Type"));
}

async function tryRetrieve(retrievePage, pageId) {
  try {
    return await retrievePage(pageId);
  } catch (err) {
    // Missing, unshared or malformed IDs are a 404, not a server error.
    if (["object_not_found", "validation_error", "restricted_resource"].includes(err?.code)) return null;
    throw err;
  }
}

// Fresh signed URL for file <index> on <pageId>, or null when the page is not
// one of this couple's visible items or options. Costs one page read for an
// item attachment, two for an option image (the option, then its decision).
export async function resolvePortalFileUrl(pageId, index, clientPageId, retrievePage = defaultRetrievePage) {
  const page = await tryRetrieve(retrievePage, pageId);
  if (!live(page)) return null;

  let propName = null;
  if (itemShown(page, clientPageId)) {
    propName = "Attachments";
  } else if (parentIn(page, OPTION_PARENTS) && P.text(page, "Option name")) {
    // Same integrity rule as mapOption: the option's Decision must be a shown
    // Decision item that lists this option.
    for (const itemId of P.relationIds(page, "Decision")) {
      const item = await tryRetrieve(retrievePage, itemId);
      if (itemShown(item, clientPageId)
        && P.select(item, "Type") === "Decision"
        && P.relationIds(item, "Options").some(id => sameId(id, page.id))) {
        propName = "Images";
        break;
      }
    }
  }
  if (!propName) return null;
  return P.files(page, propName)[index]?.url || null;
}

// ---------- Write ----------

// The portal's only write. Returns { ok: true, item } or { ok: false, status, error }.
// Every check runs against a fresh read of the item page, never the cache.
export async function respondToDecision({ clientPageId, itemId, optionId, comment }, clients = {}) {
  const reader = clients.reader ?? getNotion();
  const writer = clients.writer ?? getNotionWriter();
  if (!/^[0-9a-f]{32}$/.test(normalizeId(itemId))) return { ok: false, status: 400, error: "Bad item" };
  if (optionId && !/^[0-9a-f]{32}$/.test(normalizeId(optionId))) return { ok: false, status: 400, error: "Bad option" };
  const text = String(comment ?? "").trim().slice(0, COMMENT_MAX_CHARS);
  if (!optionId && !text) return { ok: false, status: 400, error: "Choose an option or write a comment" };

  let page;
  try {
    page = await reader.pages.retrieve({ page_id: itemId });
  } catch (err) {
    if (err?.code === "object_not_found") return { ok: false, status: 404, error: "Not found" };
    throw err;
  }
  if (page?.archived || page?.in_trash) return { ok: false, status: 404, error: "Not found" };

  // Ownership and visibility. Same 404 for "not yours" and "does not exist".
  if (!P.relationIds(page, "Couple").some(id => sameId(id, clientPageId))) return { ok: false, status: 404, error: "Not found" };
  if (P.select(page, "Type") !== "Decision") return { ok: false, status: 404, error: "Not found" };
  const status = P.select(page, "Status");
  if (status === "Closed") return { ok: false, status: 409, error: "This decision is closed" };
  if (!PORTAL_ITEM_VISIBLE_STATUSES.includes(status)) return { ok: false, status: 404, error: "Not found" };

  // The option must be one of this item's own options, and must point back at
  // this item (same integrity check the Decisions tab applies when rendering).
  if (optionId) {
    const badOption = { ok: false, status: 400, error: "That option does not belong to this decision" };
    if (!P.relationIds(page, "Options").some(id => sameId(id, optionId))) return badOption;
    let optionPage;
    try {
      optionPage = await reader.pages.retrieve({ page_id: optionId });
    } catch (err) {
      if (err?.code === "object_not_found") return badOption;
      throw err;
    }
    if (optionPage?.archived || optionPage?.in_trash) return badOption;
    if (!P.relationIds(optionPage, "Decision").some(id => sameId(id, page.id))) return badOption;
  }

  const respondedOn = todayInTokyo();
  const updated = await writer.pages.update({
    page_id: page.id,
    properties: {
      "Couple's choice": { relation: optionId ? [{ id: optionId }] : [] },
      "Couple's comment": { rich_text: text ? [{ type: "text", text: { content: text } }] : [] },
      "Responded on": { date: { start: respondedOn } },
      Status: { status: { name: "Answered" } },
    },
  });

  return {
    ok: true,
    item: {
      id: normalizeId(updated.id ?? page.id),
      status: "answered",
      choiceId: optionId ? normalizeId(optionId) : null,
      comment: text,
      respondedOn,
      respondedOnLabel: fmtLong(respondedOn),
    },
  };
}
