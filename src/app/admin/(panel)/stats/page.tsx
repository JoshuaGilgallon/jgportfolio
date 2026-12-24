import type { Metadata } from "next";
import Link from "next/link";
import { OwnViewsToggle } from "@/components/admin/own-views";
import { ViewsChart } from "@/components/admin/views-chart";
import { ChevronLeft } from "@/components/icons";
import { linkTargets } from "@/lib/admin/store";
import { requireAdmin } from "@/lib/session";
import { getStats } from "@/lib/views";
import a from "@/components/admin/admin.module.css";
import s from "@/components/admin/stats.module.css";

// fine to block, it's private
export const instant = false;

export const metadata: Metadata = { title: "Stats" };

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: null, label: "All" },
];
const DEFAULT_DAYS = 30;
// rows before the rest fold away
const TOP = 8;

const number = (n: number) => n.toLocaleString("en-GB");

function statsHref(days: number | null, path: string | null) {
  const params = new URLSearchParams();
  if (days !== DEFAULT_DAYS) params.set("days", days === null ? "all" : String(days));
  if (path !== null) params.set("page", path);
  return params.size ? `/admin/stats?${params}` : "/admin/stats";
}

export default async function StatsPage({ searchParams }: PageProps<"/admin/stats">) {
  await requireAdmin();
  const query = await searchParams;
  const range = RANGES.find((r) => query.days === (r.days === null ? "all" : String(r.days)));
  const days = range ? range.days : DEFAULT_DAYS;
  const path = typeof query.page === "string" ? query.page : null;

  const [stats, targets] = await Promise.all([getStats(days, path), linkTargets()]);
  // a page that's gone or renamed only has its address left
  const titles = new Map(targets.map((target) => [target.path, target.title]));
  const titleOf = (at: string) => titles.get(at) ?? at;

  return (
    <main>
      {path !== null && (
        <Link href={statsHref(days, null)} className={`${a.back} ${s.back}`}>
          <ChevronLeft /> All pages
        </Link>
      )}
      <div className={`${a.head} ${s.head}`}>
        <h1 className={a.title}>{path === null ? "Stats" : titleOf(path)}</h1>
        <ul className={`${a.tabs} sq`} aria-label="Dates">
          {RANGES.map((r) => (
            <li key={r.label}>
              <Link
                href={statsHref(r.days, path)}
                replace
                scroll={false}
                className={`${a.tab} sq ${r.days === days ? a.tabActive : ""}`}
                aria-current={r.days === days || undefined}
              >
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {stats.empty ? (
        <div className={`${a.empty} sq`}>
          <p>No visits yet. They show up here as soon as someone opens the site.</p>
        </div>
      ) : (
        <>
          <dl className={s.tiles}>
            <Tile label="Views" value={stats.now.views} before={stats.before?.views} days={days} />
            <Tile
              label={path === null ? "Visits" : "Visits that started here"}
              value={stats.now.visits}
              before={stats.before?.visits}
              days={days}
            />
          </dl>
          <ViewsChart bars={stats.bars} monthly={stats.monthly} />
          {path === null && (
            <Ranking
              title="Pages"
              rows={stats.pages.map((page) => ({
                name: titleOf(page.path),
                detail: page.path,
                count: page.views,
                href: statsHref(days, page.path),
              }))}
            />
          )}
          <Ranking title="Where people came from" rows={stats.sources} />
        </>
      )}

      <div className={s.own}>
        <OwnViewsToggle />
        <p className={a.hint}>
          A page counts once per visit, however many times it’s reopened. Visitors get no cookies, and nothing about who
          they are is stored.
        </p>
      </div>
    </main>
  );
}

function Tile({ label, value, before, days }: { label: string; value: number; before?: number; days: number | null }) {
  const change = before ? Math.round(((value - before) / before) * 100) : null;
  return (
    <div className={`${s.tile} sq`}>
      <dt>{label}</dt>
      <dd className={s.value}>{number(value)}</dd>
      {change !== null && (
        <dd className={s.change}>
          {change === 0 ? "Same as" : `${number(Math.abs(change))}% ${change > 0 ? "up" : "down"} on`} the {days} days before
        </dd>
      )}
    </div>
  );
}

type RankingRow = { name: string; detail?: string; count: number; href?: string };

function Ranking({ title, rows }: { title: string; rows: RankingRow[] }) {
  const most = Math.max(1, ...rows.map((row) => row.count));
  const list = (some: RankingRow[]) => (
    <ul>
      {some.map((row) => {
        const inside = (
          <>
            <span className={s.fill} style={{ width: `${(row.count / most) * 100}%` }} />
            <span className={s.name}>
              {row.name}
              {row.detail && row.detail !== row.name && <span className={s.detail}>{row.detail}</span>}
            </span>
            <span className={s.count}>{number(row.count)}</span>
          </>
        );
        return (
          <li key={row.detail ?? row.name}>
            {row.href ? (
              <Link href={row.href} className={s.row}>
                {inside}
              </Link>
            ) : (
              <span className={s.row}>{inside}</span>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <section className={s.ranking}>
      <h2 className={s.heading}>{title}</h2>
      {rows.length === 0 ? <p className={s.none}>Nothing in these days.</p> : list(rows.slice(0, TOP))}
      {rows.length > TOP && (
        <details className={s.more}>
          <summary>{number(rows.length - TOP)} more</summary>
          {list(rows.slice(TOP))}
        </details>
      )}
    </section>
  );
}
