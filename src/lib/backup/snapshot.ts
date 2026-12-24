import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { createClient, type Client, type Transaction } from "@libsql/client";

// the whole database as one gzipped sqlite file, and back again

const url = () => process.env.DATABASE_URL || "file:./data/portfolio.db";

// bigint so numbers come through exactly
const openDatabase = () =>
  createClient({
    url: url(),
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
    intMode: "bigint",
    // images don't compress, and the server spends seconds on each one trying
    fetch: (request: Request) => {
      request.headers.set("accept-encoding", "identity");
      return fetch(request);
    },
  });
const openFile = (path: string) => createClient({ url: `file:${path}`, intMode: "bigint" });

async function withTempFile<T>(run: (path: string) => Promise<T>) {
  const folder = await mkdtemp(join(tmpdir(), "portfolio-backup-"));
  try {
    return await run(join(folder, "portfolio.db"));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export function takeSnapshot() {
  return withTempFile(async (path) => {
    const source = openDatabase();
    try {
      // a server would write the file on its own disk, so that one gets copied row by row
      if (source.protocol === "file") await source.execute({ sql: "VACUUM INTO ?", args: [path] });
      else await copyInto(source, path);
    } finally {
      source.close();
    }
    return promisify(gzip)(await readFile(path));
  });
}

async function copyInto(source: Client, path: string) {
  const file = openFile(path);
  try {
    await copy(source, file);
  } finally {
    file.close();
  }
}

// replaces everything in the database, or nothing if it fails
export function restoreSnapshot(snapshot: Buffer) {
  return withTempFile(async (path) => {
    await writeFile(path, await promisify(gunzip)(snapshot));
    const file = openFile(path);
    const target = openDatabase();
    try {
      await copy(file, target);
    } finally {
      file.close();
      target.close();
    }
  });
}

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

async function schemaOf(tx: Transaction) {
  const { rows } = await tx.execute("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL");
  // the engine keeps its own tables in there too
  return (rows as unknown as { type: string; name: string; sql: string }[]).filter(({ name }) => !/^(sqlite_|libsql_|_litestream_)/.test(name));
}

async function copy(source: Client, target: Client) {
  const from = await source.transaction("read");
  try {
    const to = await target.transaction("write");
    try {
      for (const { type, name } of await schemaOf(to)) if (type === "table") await to.execute(`DROP TABLE ${quote(name)}`);
      const schema = await schemaOf(from);
      const tables = schema.filter(({ type }) => type === "table");
      for (const { sql } of tables) await to.execute(sql);
      for (const { name } of tables) await copyRows(from, to, name);
      // where auto ids carry on from
      await to.execute("DELETE FROM sqlite_sequence");
      const { rows } = await from.execute("SELECT name, seq FROM sqlite_sequence");
      for (const { name, seq } of rows) await to.execute({ sql: "INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)", args: [name, seq] });
      for (const { type, sql } of schema) if (type !== "table") await to.execute(sql);
      await to.commit();
    } finally {
      to.close();
    }
  } finally {
    from.close();
  }
}

// a libsql server won't answer with more than 10 mb at once, and one image can be 4
const MAX_READ = 3_000_000;

async function copyRows(from: Transaction, to: Transaction, table: string) {
  const { rows: info } = await from.execute(`PRAGMA table_info(${quote(table)})`);
  const columns = info.map(({ name }) => quote(String(name)));
  const bytes = columns.map((column) => `ifnull(length(CAST(${column} AS BLOB)), 0)`).join(" + ");
  const { rows: sizes } = await from.execute(`SELECT rowid, ${bytes} FROM ${quote(table)} ORDER BY rowid`);
  const insert = `INSERT INTO ${quote(table)} (rowid, ${columns}) VALUES (?, ${columns.map(() => "?")})`;

  for (let start = 0; start < sizes.length; ) {
    let end = start;
    let total = 0;
    do total += Number(sizes[end++][1]) + 100;
    while (end < sizes.length && total + Number(sizes[end][1]) < MAX_READ);
    const { rows } = await from.execute({
      sql: `SELECT rowid, ${columns} FROM ${quote(table)} WHERE rowid BETWEEN ? AND ? ORDER BY rowid`,
      args: [sizes[start][0], sizes[end - 1][0]],
    });
    await to.batch(rows.map((row) => ({ sql: insert, args: Array.from(row) })));
    start = end;
  }
}
