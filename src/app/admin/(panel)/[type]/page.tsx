import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MoveButtons } from "@/components/admin/move-buttons";
import { UndoBar } from "@/components/admin/undo-bar";
import { contentTypes, isContentType } from "@/lib/admin/config";
import { listEntries } from "@/lib/admin/store";
import { getTrashed } from "@/lib/admin/trash";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import s from "@/components/admin/admin.module.css";

// fine to block, it's private
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/admin/[type]">): Promise<Metadata> {
  const { type } = await params;
  return { title: isContentType(type) ? contentTypes[type].label : "Not found" };
}

export default async function ListPage({ params, searchParams }: PageProps<"/admin/[type]">) {
  await requireAdmin();
  const { type } = await params;
  if (!isContentType(type)) notFound();

  // set by deleteEntry
  const trashedId = Number((await searchParams).trashed);
  const trashed = Number.isInteger(trashedId) && trashedId > 0 ? await getTrashed(type, trashedId) : null;

  const config = contentTypes[type];
  const rows = (await listEntries(type)) as Array<{
    id: number;
    title?: string;
    label?: string;
    value?: string;
    published: boolean;
    date?: Date;
    year?: string;
    venue?: string;
    slug?: string;
    featured?: boolean;
  }>;

  return (
    <main>
      <div className={s.head}>
        <h1 className={s.title}>{config.label}</h1>
        {!("fixed" in config && config.fixed) && (
          <Link href={`/admin/${type}/new`} className={s.primary}>
            New {config.singular}
          </Link>
        )}
      </div>

      <UndoBar key={trashedId || 0} item={trashed} />

      {rows.length === 0 ? (
        <div className={`${s.empty} sq`}>
          <p>No {config.label.toLowerCase()} yet.</p>
        </div>
      ) : (
        <ul className={`${s.list} sq`}>
          {rows.map((row, i) => {
            const title = row.title ?? row.label ?? "Untitled";
            const detail =
              type === "posts" && row.date
                ? formatDate(row.date)
                : type === "links"
                  ? row.value
                  : type === "pages"
                    ? `/${row.slug}`
                    : [row.venue, row.year, row.featured && "Featured"].filter(Boolean).join(" · ");
            return (
              <li key={row.id} className={s.item}>
                <Link href={`/admin/${type}/${row.id}`} className={s.row}>
                  <span className={s.rowTitle}>{title}</span>
                  {!row.published && <span className={`${s.badge} sq`}>{type === "links" || type === "pages" ? "Hidden" : "Draft"}</span>}
                  {detail && <span className={s.rowMeta}>{detail}</span>}
                </Link>
                {config.ordered && (
                  <MoveButtons type={type} id={row.id} first={i === 0} last={i === rows.length - 1} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
