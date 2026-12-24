// runs before dev and build
import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { addMissingShortLinks } from "../src/lib/short-code";

const url = process.env.DATABASE_URL ?? "file:./data/portfolio.db";
if (url.startsWith("file:")) mkdirSync("data", { recursive: true });

async function main() {
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "./drizzle" });
  await addMissingShortLinks(db);
  client.close();
  console.log("✓ Database is up to date");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
