// usage: npm run db:restore            lists the backups
//        npm run db:restore -- latest  or a name from the list. replaces the whole database
import { download, listStored, upload } from "../src/lib/backup/r2";
import { restoreSnapshot, takeSnapshot } from "../src/lib/backup/snapshot";

async function main() {
  const [wanted] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const stored = await listStored();
  if (!wanted) {
    for (const { name, bytes } of stored) console.log(`${name}  ${Math.ceil(bytes / 1e3)} KB`);
    console.log(stored.length ? "\nRestore one with: npm run db:restore -- <name>" : "No backups yet.");
    return;
  }

  const chosen = wanted === "latest" ? stored[0] : stored.find(({ name }) => name === wanted);
  if (!chosen) throw new Error(`There’s no backup called ${wanted}.`);
  const snapshot = await download(chosen.name);

  if (!process.argv.includes("--no-backup")) {
    const { name } = await upload(new Date(), await takeSnapshot()).catch((error) => {
      throw new Error("Couldn’t back up the current database first. Add --no-backup to restore anyway.", { cause: error });
    });
    console.log(`✓ Kept what was there as ${name}`);
  }
  await restoreSnapshot(snapshot);
  console.log(`✓ Restored ${chosen.name}. Restart the site to show it.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
