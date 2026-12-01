// Date and money formatting shared by the portal mappers.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function parseISODate(s) {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

// "May 2, 2027"
export function fmtLong(iso) {
  const d = parseISODate(iso);
  if (!d) return "";
  return `${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

// "Friday, May 2"
export function fmtWeekday(iso) {
  const d = parseISODate(iso);
  if (!d) return "";
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

// "May 2 to 6, 2027" or "Mar 28 to Apr 2, 2027" or "May 2, 2027"
export function fmtRange(range) {
  if (!range?.start) return "";
  const a = parseISODate(range.start);
  const b = parseISODate(range.end);
  if (!a) return "";
  if (!b || b.getTime() === a.getTime()) return fmtLong(range.start);
  const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  if (sameMonth) return `${MONTHS_LONG[a.getUTCMonth()]} ${a.getUTCDate()} to ${b.getUTCDate()}, ${a.getUTCFullYear()}`;
  return `${MONTHS[a.getUTCMonth()]} ${a.getUTCDate()} to ${MONTHS[b.getUTCMonth()]} ${b.getUTCDate()}, ${b.getUTCFullYear()}`;
}

export function daysUntil(iso, now) {
  const d = parseISODate(iso);
  if (!d) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((d.getTime() - today) / 86400000);
}

// Portal Options prices are yen. Rendered as "50,000 yen", never with the ¥ symbol.
export function fmtYen(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "";
  return `${Math.round(n).toLocaleString("en-US")} yen`;
}

// Today's calendar date in Japan, as YYYY-MM-DD. Used for "Responded on".
export function todayInTokyo(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
