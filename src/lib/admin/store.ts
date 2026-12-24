import "server-only";
import { and, asc, desc, eq, like, max, notInArray, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { parseCover, writeCover } from "@/lib/cover";
import { isoDate, slugify } from "@/lib/format";
import type { ContentType, EntryValues, LinkTarget, MediaItem, WrittenType } from "./config";

// no auth checks here, callers must do it

export const tables = {
  posts: schema.posts,
  projects: schema.projects,
  publications: schema.publications,
  links: schema.links,
  pages: schema.pages,
};

const text = (maxLength: number) => z.string().trim().max(maxLength, `Keep this under ${maxLength} characters.`);
const required = (maxLength: number) => text(maxLength).min(1, "This field is required.");
const webUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Use a full URL starting with https://");
// the site's csp only loads images over https
const imageUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), "Use a full image URL starting with https://");
// languages arrive as one json field from the languages editor
const languages = z
  .string()
  .max(20_000)
  .transform((v, ctx) => {
    try {
      return JSON.parse(v || "[]") as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "Couldn’t read the languages, try again." });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(
        z.object({
          name: text(40).min(1, "Each language needs a name."),
          logoUrl: imageUrl.refine((v) => v !== "", "Each language needs a logo link."),
          main: z.boolean(),
        }),
      )
      .max(30, "Keep it under 30 languages."),
  )
  .transform((v) => JSON.stringify(v));
// one json field from the cover editor. anything it wouldn't write reads as no cover
const cover = z
  .string()
  .max(500)
  .transform((v) => writeCover(parseCover(v)));
const linkUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || /^(https?:\/\/|mailto:)[^\s]+$/i.test(v), "Use a URL starting with https:// or mailto:");
const slug = z
  .string()
  .trim()
  .max(80)
  .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Lowercase letters, numbers and dashes only.");
const flag = z.string().optional().transform((v) => v === "on");
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.")
  .transform((v) => new Date(`${v}T00:00:00Z`))
  .refine((d) => !Number.isNaN(d.getTime()), "Pick a valid date.");

const validators = {
  posts: z.object({
    title: required(200),
    slug,
    date,
    summary: text(400),
    body: text(200_000),
    published: flag,
  }),
  projects: z.object({
    title: required(200),
    slug,
    year: text(20),
    summary: text(400),
    tags: text(200),
    url: webUrl,
    repoUrl: webUrl,
    logoUrl: imageUrl,
    cover,
    featured: flag,
    body: text(200_000),
    published: flag,
  }),
  publications: z.object({
    title: required(300),
    authors: text(400),
    venue: text(200),
    year: text(20),
    url: webUrl,
    published: flag,
  }),
  links: z.object({
    kind: z.enum(["email", "github", "discord", "linkedin", "x", "website"]),
    label: required(40),
    value: required(200),
    href: linkUrl,
    published: flag,
  }),
  pages: z.object({
    title: required(200),
    summary: text(400),
    languages,
    body: text(200_000),
    published: flag,
  }),
} satisfies Record<ContentType, z.ZodType>;

export type ParsedEntry<T extends ContentType> = z.output<(typeof validators)[T]>;

export function parseEntry<T extends ContentType>(type: T, formData: FormData) {
  const raw: Record<string, unknown> = {};
  for (const [key, value] of formData) if (typeof value === "string") raw[key] = value;
  const result = validators[type].safeParse(raw);
  if (result.success) {
    const data = result.data as Record<string, unknown>;
    if ("slug" in data && !data.slug) data.slug = slugify(String(data.title)) || `untitled-${Date.now()}`;
    return { data: data as ParsedEntry<T> };
  }
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "");
    fieldErrors[key] ??= issue.message;
  }
  return { fieldErrors };
}

export async function listEntries(type: ContentType) {
  const table = tables[type];
  if (type === "posts") {
    return db.select().from(schema.posts).orderBy(desc(schema.posts.date), desc(schema.posts.id));
  }
  const ordered = table as
    | typeof schema.projects
    | typeof schema.publications
    | typeof schema.links
    | typeof schema.pages;
  return db.select().from(ordered).orderBy(asc(ordered.position), desc(ordered.id));
}

export async function getEntry(type: ContentType, id: number) {
  const table = tables[type];
  const [row] = await db.select().from(table).where(eq(table.id, id)).limit(1);
  return row ?? null;
}

export async function nextPosition(type: Exclude<ContentType, "posts">) {
  const table = tables[type];
  const [row] = await db.select({ value: max(table.position) }).from(table);
  return (row?.value ?? -1) + 1;
}

export function toFormValues(row: Record<string, unknown>): EntryValues {
  const values: EntryValues = {};
  for (const [key, value] of Object.entries(row)) {
    if (value instanceof Date) values[key] = isoDate(value);
    else if (typeof value === "boolean") values[key] = value;
    else if (value != null) values[key] = String(value);
  }
  return values;
}

export function defaultValues(type: ContentType): EntryValues {
  switch (type) {
    case "posts":
      return { date: isoDate(new Date()), published: false };
    case "links":
      return { kind: "website", published: true };
    default:
      return { published: false };
  }
}

/* history */

const KEEP_REVISIONS = 50;

type Written = { title: string; summary: string; body: string };

// keeps what a save is about to replace, when it changes any of the writing
export async function keepRevision(type: WrittenType, entryId: number, next: Written) {
  const table = tables[type];
  const [row] = await db
    .select({ title: table.title, summary: table.summary, body: table.body, savedAt: table.updatedAt })
    .from(table)
    .where(eq(table.id, entryId))
    .limit(1);
  if (!row || (row.title === next.title && row.summary === next.summary && row.body === next.body)) return;
  await db.insert(schema.revisions).values({ type, entryId, ...row });
  const kept = db
    .select({ id: schema.revisions.id })
    .from(schema.revisions)
    .where(ofEntry(type, entryId))
    .orderBy(desc(schema.revisions.id))
    .limit(KEEP_REVISIONS);
  await db.delete(schema.revisions).where(and(ofEntry(type, entryId), notInArray(schema.revisions.id, kept)));
}

export const ofEntry = (type: ContentType, entryId: number) =>
  and(eq(schema.revisions.type, type), eq(schema.revisions.entryId, entryId));

/* slabs */

// every page a slab can link to, drafts included since they may be published first
export async function linkTargets(): Promise<LinkTarget[]> {
  const [pages, projects, posts] = await Promise.all([listEntries("pages"), listEntries("projects"), listEntries("posts")]);
  const targets = (rows: unknown[], section: string, base: string) =>
    (rows as { slug: string; title: string; published: boolean }[]).map(({ slug, title, published }) => ({
      path: `${base}/${slug}`,
      title,
      section,
      published,
    }));
  return [
    { path: "/", title: "Home", section: "Pages", published: true },
    ...targets(pages, "Pages", ""),
    { path: "/projects", title: "Projects", section: "Pages", published: true },
    { path: "/writing", title: "Writing", section: "Pages", published: true },
    ...targets(projects, "Projects", "/projects"),
    ...targets(posts, "Writing", "/writing"),
  ];
}

/* images */

export async function listMedia(): Promise<MediaItem[]> {
  const { file, name, bytes, createdAt } = schema.media;
  return db.select({ file, name, bytes }).from(schema.media).orderBy(desc(createdAt), desc(file));
}

// the entries that show an image, by title. ones in the trash count, they may come back
export async function mediaUses(file: string) {
  const shown = `%/media/${file}%`;
  const { posts, projects, pages, trash } = schema;
  const [trashed, ...rows] = await Promise.all([
    db.select({ title: trash.title }).from(trash).where(like(trash.data, shown)),
    db.select({ title: posts.title }).from(posts).where(like(posts.body, shown)),
    db.select({ title: projects.title }).from(projects).where(or(like(projects.body, shown), like(projects.cover, shown))),
    db.select({ title: pages.title }).from(pages).where(like(pages.body, shown)),
  ]);
  return [...rows.flat().map((row) => `“${row.title}”`), ...trashed.map((row) => `“${row.title}” in the trash`)];
}
