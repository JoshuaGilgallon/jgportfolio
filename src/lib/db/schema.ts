import { blob, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
};

export const posts = sqliteTable("posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  date: integer("date", { mode: "timestamp" }).notNull(),
  published: integer("published", { mode: "boolean" }).notNull().default(false),
  ...timestamps,
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  year: text("year").notNull().default(""),
  tags: text("tags").notNull().default(""),
  url: text("url").notNull().default(""),
  repoUrl: text("repo_url").notNull().default(""),
  // link to the card's logo image, drawn in a squircle. empty uses the built in marks
  logoUrl: text("logo_url").notNull().default(""),
  // json { on, url, x, y }, empty for none. read it with coverOf in lib/cover.ts
  cover: text("cover").notNull().default(""),
  // shown on the home page, every published project is on /projects
  featured: integer("featured", { mode: "boolean" }).notNull().default(false),
  position: integer("position").notNull().default(0),
  published: integer("published", { mode: "boolean" }).notNull().default(false),
  ...timestamps,
});

export const publications = sqliteTable("publications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  authors: text("authors").notNull().default(""),
  venue: text("venue").notNull().default(""),
  year: text("year").notNull().default(""),
  url: text("url").notNull().default(""),
  position: integer("position").notNull().default(0),
  published: integer("published", { mode: "boolean" }).notNull().default(false),
  ...timestamps,
});

export const links = sqliteTable("links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull().default("website"),
  label: text("label").notNull(),
  value: text("value").notNull().default(""),
  href: text("href").notNull().default(""),
  position: integer("position").notNull().default(0),
  published: integer("published", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
});

// fixed pages like about, edited in admin but not created or deleted there
export const pages = sqliteTable("pages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  // json [{ name, logoUrl, main }], see PageLanguage
  languages: text("languages").notNull().default("[]"),
  body: text("body").notNull().default(""),
  position: integer("position").notNull().default(0),
  published: integer("published", { mode: "boolean" }).notNull().default(false),
  ...timestamps,
});

// images added in the editor, served from /media/[file]. already shrunk by the browser
export const media = sqliteTable("media", {
  // the file name in the url: a random id, the size in pixels, the extension
  file: text("file").primaryKey(),
  name: text("name").notNull().default(""),
  type: text("type").notNull(),
  bytes: integer("bytes").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  createdAt: timestamps.createdAt,
});

// what an entry said before each save, for the editor's history
export const revisions = sqliteTable(
  "revisions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type").notNull(),
    entryId: integer("entry_id").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    body: text("body").notNull().default(""),
    // when this version was saved, not when it was replaced
    savedAt: integer("saved_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("revisions_entry").on(t.type, t.entryId)],
);

// deleted entries, moved here whole so nothing that reads the tables above can show one.
// their revisions stay put, entry ids are never reused
export const trash = sqliteTable(
  "trash",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type").notNull(),
    entryId: integer("entry_id").notNull(),
    title: text("title").notNull(),
    // the whole row
    data: text("data", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    deletedAt: integer("deleted_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("trash_entry").on(t.type, t.entryId)],
);

// short share links, joshuagilgallon.com/xxxx. a row outlives its entry, so an old link
// can never start pointing at something else
export const shortLinks = sqliteTable(
  "short_links",
  {
    code: text("code").primaryKey(),
    type: text("type", { enum: ["posts", "projects"] }).notNull(),
    entryId: integer("entry_id").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [uniqueIndex("short_links_entry").on(t.type, t.entryId)],
);

// page views, only ever as daily totals so there's nothing here about a person
export const views = sqliteTable(
  "views",
  {
    // yyyy-mm-dd in site.timeZone
    day: text("day").notNull(),
    path: text("path").notNull(),
    // where a visit started from: a host, a ?ref= tag or "direct".
    // empty when they came from another page here
    source: text("source").notNull().default(""),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.path, t.source] })],
);

export type Post = typeof posts.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Publication = typeof publications.$inferSelect;
export type Link = typeof links.$inferSelect;
export type Page = typeof pages.$inferSelect;
export type PageLanguage = { name: string; logoUrl: string; main: boolean };
