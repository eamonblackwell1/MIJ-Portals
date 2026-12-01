import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { retrievePageCached } from "@/lib/notion/cached";
import { resolvePortalFileUrl } from "@/lib/notion/items";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Serves file <i> of a Portal Item (Attachments) or Portal Option (Images) to
// the signed-in couple by redirecting to a fresh, short-lived Notion URL.
// Only the requested page (and, for an option, its decision) is read from
// Notion; the ownership check mirrors the portal's own rules, so a Closed
// item's files, another couple's files, and anything else 404 here.
export async function GET(request, { params }) {
  const { id } = await params;
  const jar = await cookies();
  const session = verifySessionToken(jar.get(SESSION_COOKIE)?.value);
  if (!session) return new NextResponse("Not signed in", { status: 401 });
  if (!/^[0-9a-f-]{32,36}$/i.test(id ?? "")) return new NextResponse("Not found", { status: 404 });
  const index = Number(new URL(request.url).searchParams.get("i") ?? "0");
  if (!Number.isInteger(index) || index < 0 || index > 50) return new NextResponse("Not found", { status: 404 });

  try {
    const url = await resolvePortalFileUrl(id, index, session.clientId, retrievePageCached);
    if (!url) return new NextResponse("Not found", { status: 404 });
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("File route error:", err?.code ?? "", err?.message ?? err);
    return new NextResponse("Server error", { status: 500 });
  }
}
