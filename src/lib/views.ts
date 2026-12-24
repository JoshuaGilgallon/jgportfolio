import "server-only";
import { and, asc, between, desc, eq, min, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageTitle } from "./page-titles";
import { site } from "./site";

const { views } = schema;

// sources are sent by the browser, so a day can only collect so many made up ones
const MAX_SOURCES = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

/* days, as yyyy-mm-dd */

// sweden writes dates that way
const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: site.timeZone });
const today = () => dayFormat.format(new Date());
const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);

/* counting */

function cleanSource(source: string) {
  if (!source) return "";
  const name = source.trim().toLowerCase().replace(/^www\./, "");
  return /^[a-z0-9][a-z0-9._-]{0,99}$/.test(name) ? name : "direct";
}

export async function recordView(path: string, rawSource: string) {
  if ((await pageTitle(path)) === null) return;
  const day = today();
  let source = cleanSource(rawSource);
  if (source) {
    const known = await db.selectDistinct({ source: views.source }).from(views).where(eq(views.day, day));
    if (known.length >= MAX_SOURCES && !known.some((row) => row.source === source)) source = "other";
  }
  await db
    .insert(views)
    .values({ day, path, source, count: 1 })
    .onConflictDoUpdate({ target: [views.day, views.path, views.source], set: { count: sql`${views.count} + 1` } });
}

/* reading */

// one site can send people from a few hosts
const NAMES: [RegExp, string][] = [
  [/^direct$/, "Direct"],
  [/^other$/, "Other"],
  [/^google$|(^|\.)google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/^github$|(^|\.)github\.com$/, "GitHub"],
  [/^linkedin$|(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\.android$/, "LinkedIn"],
  [/^twitter$|^x$|^t\.co$|(^|\.)(twitter|x)\.com$/, "X"],
  [/^reddit$|(^|\.)reddit\.com$|^com\.reddit\.frontpage$/, "Reddit"],
  [/^discord$|(^|\.)discord(app)?\.com$/, "Discord"],
  [/^news\.ycombinator\.com$/, "Hacker News"],
  [/^facebook$|(^|\.)facebook\.com$/, "Facebook"],
  [/^instagram$|(^|\.)instagram\.com$/, "Instagram"],
  [/^youtube$|(^|\.)youtube\.com$/, "YouTube"],
  [/^chatgpt(\.com)?$/, "ChatGPT"],
  [/^claude(\.ai)?$/, "Claude"],
];

const sourceName = (source: string) => NAMES.find(([pattern]) => pattern.test(source))?.[1] ?? source;

const total = sql<number>`coalesce(sum(${views.count}), 0)`.mapWith(Number);
// a visit is a view that started from somewhere else
const arrived = sql<number>`coalesce(sum(case when ${views.source} <> '' then ${views.count} else 0 end), 0)`.mapWith(Number);

export type Totals = { views: number; visits: number };
// from is the first day of the bar, a day or a whole month
export type Bar = Totals & { from: string };

// past this it's a bar a month
const MAX_DAYS = 92;

// days null is everything so far. path narrows it to one page
export async function getStats(days: number | null, path: string | null) {
  const end = today();
  const [{ first }] = await db.select({ first: min(views.day) }).from(views);
  const start = days ? addDays(end, 1 - days) : (first ?? end);
  const within = (from: string, to: string) =>
    and(between(views.day, from, to), path === null ? undefined : eq(views.path, path));
  const range = within(start, end);
  // only compared when the days before were all counted too
  const comparable = days !== null && first !== null && first <= addDays(start, -days);

  const [byDay, pages, bySource, [before]] = await Promise.all([
    db.select({ day: views.day, views: total, visits: arrived }).from(views).where(range).groupBy(views.day).orderBy(asc(views.day)),
    db.select({ path: views.path, views: total }).from(views).where(range).groupBy(views.path).orderBy(desc(total), asc(views.path)),
    db
      .select({ source: views.source, count: total })
      .from(views)
      // moving around the site is only worth showing for one page
      .where(path === null ? and(range, ne(views.source, "")) : range)
      .groupBy(views.source),
    comparable
      ? db.select({ views: total, visits: arrived }).from(views).where(within(addDays(start, -days), addDays(start, -1)))
      : [null],
  ]);

  const monthly = (Date.parse(end) - Date.parse(start)) / DAY_MS >= MAX_DAYS;
  const bars = new Map<string, Bar>();
  // empty days still get a bar
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const from = monthly ? `${day.slice(0, 7)}-01` : day;
    if (!bars.has(from)) bars.set(from, { from, views: 0, visits: 0 });
  }
  const now: Totals = { views: 0, visits: 0 };
  for (const row of byDay) {
    const bar = bars.get(monthly ? `${row.day.slice(0, 7)}-01` : row.day);
    for (const sum of bar ? [bar, now] : [now]) {
      sum.views += row.views;
      sum.visits += row.visits;
    }
  }

  const sources = new Map<string, number>();
  for (const { source, count } of bySource) {
    const name = source ? sourceName(source) : "Elsewhere on this site";
    sources.set(name, (sources.get(name) ?? 0) + count);
  }

  return {
    empty: first === null,
    now,
    before,
    monthly,
    bars: [...bars.values()],
    pages,
    sources: [...sources].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  };
}
