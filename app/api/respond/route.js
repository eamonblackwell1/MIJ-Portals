import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { findClientBySlug } from "@/lib/notion/portal";
import { respondToDecision } from "@/lib/notion/items";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The portal's only write. A signed-in couple answers (or re-answers) one of
// their own Decisions: { itemId, optionId | null, comment }.
// Writes Couple's choice, Couple's comment, Responded on (today, Japan) and
// Status = Answered on that Portal Item, then drops the couple's 30-second
// cache so the next load reflects the answer.
export async function POST(request) {
  const jar = await cookies();
  const session = verifySessionToken(jar.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const itemId = String(body?.itemId ?? "").trim();
  const optionId = body?.optionId ? String(body.optionId).trim() : null;
  const comment = typeof body?.comment === "string" ? body.comment : "";
  if (!itemId) return NextResponse.json({ error: "Missing item" }, { status: 400 });

  try {
    // Same gate as the page: the portal must still exist, be enabled, not be a
    // TEMPLATE row, and match the session's client.
    const client = await findClientBySlug(session.slug);
    if (!client || !client.enabled || client.id !== session.clientId) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }

    const result = await respondToDecision({ clientPageId: client.id, itemId, optionId, comment });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

    // { expire: 0 } expires the couple's cached payload outright, so the very
    // next page load re-reads Notion. The "max" profile would instead serve the
    // stale payload once more and refresh in the background, which made the
    // answer flicker back to "Decisions needed" after submit.
    revalidateTag(`client:${client.id}`, { expire: 0 });
    return NextResponse.json({ ok: true, item: result.item }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Respond error:", err?.code ?? "", err?.message ?? err);
    const status = err?.status === 403 || err?.code === "restricted_resource" ? 503 : 500;
    const msg = status === 503 ? "The portal cannot save answers right now" : "Server error";
    return NextResponse.json({ error: msg }, { status });
  }
}
