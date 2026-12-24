import { and, eq, notExists } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { posts, projects, shortLinks } from "./db/schema";

// makes the codes in short links. relative imports only, scripts/ uses this too

export const sharedTables = { posts, projects };
export type SharedType = keyof typeof sharedTables;

// no i, l, o, 0 or 1, they're easy to misread
const LETTERS = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";
const ALPHABET = LETTERS + DIGITS;
const LENGTH = 4;

// always has a digit, so a code can't be a word. the site's own addresses are words,
// which keeps the two apart, new pages included
export const isShortCode = (text: string) => /^(?=.*\d)[a-z\d]{4}$/.test(text);

function newCode() {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint32Array(LENGTH));
    const code = [...bytes].map((n) => ALPHABET[n % ALPHABET.length]).join("");
    if (isShortCode(code)) return code;
  }
}

// drizzle's type depends on the schema it was given, any will do
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = LibSQLDatabase<any>;

// gives an entry a short link, unless it has one already
export async function addShortLink(db: Db, type: SharedType, entryId: number) {
  // a taken code is skipped, so try another
  for (let tries = 0; tries < 20; tries++) {
    const added = await db.insert(shortLinks).values({ code: newCode(), type, entryId }).onConflictDoNothing().returning();
    if (added.length) return;
    const [existing] = await db
      .select({ code: shortLinks.code })
      .from(shortLinks)
      .where(and(eq(shortLinks.type, type), eq(shortLinks.entryId, entryId)));
    if (existing) return;
  }
  throw new Error(`No free short code for ${type} ${entryId}`);
}

// for entries made before short links, or outside the admin
export async function addMissingShortLinks(db: Db) {
  for (const type of ["posts", "projects"] as const) {
    const table = sharedTables[type];
    const link = db
      .select({ code: shortLinks.code })
      .from(shortLinks)
      .where(and(eq(shortLinks.type, type), eq(shortLinks.entryId, table.id)));
    const missing = await db.select({ id: table.id }).from(table).where(notExists(link));
    for (const { id } of missing) await addShortLink(db, type, id);
  }
}
