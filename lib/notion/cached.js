import { unstable_cache } from "next/cache";
import { loadPortalDataUncached } from "./portal.js";
import { getNotion } from "./client.js";

const REVALIDATE_SECONDS = 30;

// Cached per client. Notion-hosted file URLs are deliberately NOT part of the
// cached payload (see mapDocuments in portal.js), so nothing cached here can go
// stale in a way that matters.
export function loadPortalData(clientPageId) {
  return unstable_cache(
    () => loadPortalDataUncached(clientPageId),
    ["portal-data", clientPageId],
    { revalidate: REVALIDATE_SECONDS, tags: [`client:${clientPageId}`] },
  )();
}

// A single Notion page, cached for the same 30 seconds. Used by /api/file to
// resolve a fresh signed URL for an attachment or option image without one
// Notion call per image per page view. A URL therefore lives at most 30 seconds
// in the cache, well inside Notion's roughly one-hour expiry.
export function retrievePageCached(pageId) {
  return unstable_cache(
    () => getNotion().pages.retrieve({ page_id: pageId }),
    ["portal-page", pageId],
    { revalidate: REVALIDATE_SECONDS },
  )();
}
