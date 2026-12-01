// Unit tests for resolvePortalFileUrl (the /api/file ownership check).
// Run: node scripts/test-file-route.mjs   (no Notion token needed; pages are fakes)
import assert from "node:assert/strict";
import { resolvePortalFileUrl, mapPortalItems } from "../lib/notion/items.js";

const ITEMS_DS = "eb804688-9dd5-4bea-bd70-30bca7e1f856";
const OPTIONS_DS = "9ea9c4c6-5d50-498f-adce-9475bcfc7cde";
const OTHER_DS = "26c00388-9225-4299-9f67-b9982bb7848d";
const ME = "11111111111111111111111111111111";
const THEM = "22222222222222222222222222222222";

const rel = ids => ({ type: "relation", relation: ids.map(id => ({ id })) });
const title = t => ({ type: "title", title: t ? [{ plain_text: t }] : [] });
const rt = t => ({ type: "rich_text", rich_text: t ? [{ plain_text: t }] : [] });
const status = n => ({ type: "status", status: { name: n } });
const sel = n => ({ type: "select", select: { name: n } });
const files = urls => ({ type: "files", files: urls.map((u, i) => ({ name: `f${i}`, type: "file", file: { url: u } })) });

function item(id, { couple = ME, st = "Live", type = "Decision", options = [], attachments = [], ds = ITEMS_DS, name = "Pick a florist" } = {}) {
  return { object: "page", id, parent: { type: "data_source_id", data_source_id: ds },
    properties: { Title: title(name), Couple: rel([couple]), Status: status(st), Type: sel(type),
      Options: rel(options), Attachments: files(attachments) } };
}
function option(id, { decision, images = [], ds = OPTIONS_DS, name = "Option A" } = {}) {
  return { object: "page", id, parent: { type: "data_source_id", data_source_id: ds },
    properties: { "Option name": rt(name), Decision: rel(decision ? [decision] : []), Images: files(images) } };
}

function store(pages) {
  const byId = new Map(pages.map(p => [p.id.replace(/-/g, ""), p]));
  const calls = [];
  const retrieve = async id => {
    calls.push(id);
    const p = byId.get(String(id).replace(/-/g, ""));
    if (!p) { const e = new Error("not found"); e.code = "object_not_found"; throw e; }
    return p;
  };
  return { retrieve, calls };
}

const I = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const O = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const O2 = "cccccccccccccccccccccccccccccccc";
let n = 0;
async function t(name, fn) { await fn(); n++; console.log("ok", name); }

await t("option image of my live decision -> URL, two reads", async () => {
  const s = store([item(I, { options: [O] }), option(O, { decision: I, images: ["https://img/0", "https://img/1"] })]);
  assert.equal(await resolvePortalFileUrl(O, 1, ME, s.retrieve), "https://img/1");
  assert.equal(s.calls.length, 2);
});
await t("item attachment -> URL, one read", async () => {
  const s = store([item(I, { attachments: ["https://att/0"] })]);
  assert.equal(await resolvePortalFileUrl(I, 0, ME, s.retrieve), "https://att/0");
  assert.equal(s.calls.length, 1);
});
await t("update item attachment -> URL", async () => {
  const s = store([item(I, { type: "Update", attachments: ["https://att/0"] })]);
  assert.equal(await resolvePortalFileUrl(I, 0, ME, s.retrieve), "https://att/0");
});
await t("another couple's option -> null", async () => {
  const s = store([item(I, { couple: THEM, options: [O] }), option(O, { decision: I, images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), null);
});
await t("another couple's item -> null", async () => {
  const s = store([item(I, { couple: THEM, attachments: ["https://att/0"] })]);
  assert.equal(await resolvePortalFileUrl(I, 0, ME, s.retrieve), null);
});
for (const st of ["Draft", "Waiting for check", "Closed"]) {
  await t(`${st} item and its options -> null`, async () => {
    const s = store([item(I, { st, options: [O], attachments: ["https://att/0"] }), option(O, { decision: I, images: ["https://img/0"] })]);
    assert.equal(await resolvePortalFileUrl(I, 0, ME, s.retrieve), null);
    assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), null);
  });
}
await t("Answered decision still serves", async () => {
  const s = store([item(I, { st: "Answered", options: [O] }), option(O, { decision: I, images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), "https://img/0");
});
await t("option pointing at my item but not listed by it -> null", async () => {
  const s = store([item(I, { options: [] }), option(O, { decision: I, images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), null);
});
await t("option listed by my item but pointing elsewhere -> null", async () => {
  const s = store([item(I, { options: [O] }), option(O, { decision: O2, images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), null);
});
await t("option of an Update item -> null", async () => {
  const s = store([item(I, { type: "Update", options: [O] }), option(O, { decision: I, images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), null);
});
await t("unnamed option or untitled item -> null", async () => {
  const s1 = store([item(I, { options: [O] }), option(O, { decision: I, name: "", images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s1.retrieve), null);
  const s2 = store([item(I, { name: "", attachments: ["https://att/0"] })]);
  assert.equal(await resolvePortalFileUrl(I, 0, ME, s2.retrieve), null);
});
await t("page from another database (e.g. checklist row of mine) -> null", async () => {
  const s = store([item(I, { ds: OTHER_DS, attachments: ["https://att/0"] })]);
  assert.equal(await resolvePortalFileUrl(I, 0, ME, s.retrieve), null);
});
await t("archived option -> null", async () => {
  const s = store([item(I, { options: [O] }), { ...option(O, { decision: I, images: ["https://img/0"] }), archived: true }]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), null);
});
await t("missing page -> null, not a throw", async () => {
  const s = store([]);
  assert.equal(await resolvePortalFileUrl(O, 0, ME, s.retrieve), null);
});
await t("index out of range -> null", async () => {
  const s = store([item(I, { options: [O] }), option(O, { decision: I, images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(O, 3, ME, s.retrieve), null);
});
await t("dashed IDs work", async () => {
  const dashed = O.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const s = store([item(I, { options: [dashed] }), option(dashed, { decision: I, images: ["https://img/0"] })]);
  assert.equal(await resolvePortalFileUrl(dashed, 0, ME, s.retrieve), "https://img/0");
});
await t("rate limit is not swallowed as a 404", async () => {
  const retrieve = async () => { const e = new Error("rate limited"); e.code = "rate_limited"; throw e; };
  await assert.rejects(resolvePortalFileUrl(O, 0, ME, retrieve), /rate limited/);
});
await t("parity: every file the payload links to resolves, nothing else does", async () => {
  const opts = Array.from({ length: 6 }, (_, k) => String(k + 1).repeat(32));
  const pages = [item(I, { options: opts, attachments: ["https://att/0"] }),
    ...opts.map((id, k) => option(id, { decision: k === 5 ? O2 : I, name: k === 4 ? "" : `Opt ${k}`, images: [`https://img/${k}`] }))];
  const s = store(pages);
  const data = await mapPortalItems([pages[0]], ME, s.retrieve);
  const linked = new Set(data.decisions.flatMap(d => d.options.map(o => o.id)));
  for (const id of opts) {
    const url = await resolvePortalFileUrl(id, 0, ME, s.retrieve);
    assert.equal(!!url, linked.has(id), `option ${id}`);
  }
  assert.equal(linked.size, 4);
});
console.log(`\n${n} tests passed`);
