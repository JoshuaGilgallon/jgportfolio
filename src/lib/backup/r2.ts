import { setTimeout } from "node:timers/promises";
import { AwsV4Signer } from "aws4fetch";

// no server-only here, the restore script uses it too

const REQUIRED = ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;

export type Stored = { name: string; at: number; bytes: number };

export const missingSettings = () => REQUIRED.filter((name) => !process.env[name]?.trim());

function settings() {
  const missing = missingSettings();
  if (missing.length) throw new Error(`Set ${missing.join(", ")} first.`);
  const [endpoint, bucket, accessKeyId, secretAccessKey] = REQUIRED.map((name) => process.env[name]!.trim());
  if (!URL.canParse(endpoint)) throw new Error("R2_ENDPOINT should be a full URL, like https://<account id>.r2.cloudflarestorage.com");
  const folder = (process.env.R2_PREFIX?.trim() || "portfolio").replace(/^\/+|\/+$/g, "");
  return {
    // cloudflare shows the endpoint with the bucket on the end, so only take the host
    bucketUrl: `${new URL(endpoint).origin}/${encodeURIComponent(bucket)}`,
    prefix: folder ? `${folder}/` : "",
    keys: { accessKeyId, secretAccessKey, service: "s3", region: "auto" },
  };
}

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1] ?? "";

type RequestOptions = { body?: Buffer<ArrayBuffer>; timeout?: number };

const TRIES = 3;

async function request(method: string, path: string, { body, timeout = 15_000 }: RequestOptions = {}) {
  const { bucketUrl, keys } = settings();
  for (let attempt = 1; ; attempt++) {
    const signed = await new AwsV4Signer({ ...keys, method, url: `${bucketUrl}${path}` }).sign();
    let failure: Error;
    try {
      // the body goes in here, not in a Request. next would stream that without a length and r2 wants one
      const response = await fetch(signed.url, { method, headers: signed.headers, body, cache: "no-store", signal: AbortSignal.timeout(timeout) });
      if (response.ok) return response;
      const text = await response.text().catch(() => "");
      failure = new Error(`R2 answered ${[response.status, tag(text, "Code")].filter(Boolean).join(" ")}. ${tag(text, "Message")}`.trim());
      if (response.status < 500 && response.status !== 429) throw failure;
    } catch (error) {
      if (error === failure!) throw error;
      const { name, cause } = error as Error & { cause?: { code?: string } };
      failure = new Error(name === "TimeoutError" ? "R2 took too long to answer." : `Couldn’t reach R2${cause?.code ? ` (${cause.code})` : ""}.`, { cause: error });
    }
    if (attempt === TRIES) throw failure;
    await setTimeout(attempt * 500);
  }
}

const objectPath = (name: string) => `/${encodeURI(settings().prefix + name)}`;

/* names sort by time, and only files named like this are ever listed or deleted */

const NAME = /^portfolio-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.db\.gz$/;

export const nameFor = (at: Date) => `portfolio-${at.toISOString().replace(/[:.]/g, "-")}.db.gz`;

const timeOf = (name: string) => Date.parse(name.replace(NAME, "$1T$2:$3:$4.$5Z"));

export async function upload(at: Date, body: Buffer<ArrayBuffer>) {
  const name = nameFor(at);
  await request("PUT", objectPath(name), { body, timeout: 5 * 60_000 });
  return { name, at: at.getTime(), bytes: body.length } satisfies Stored;
}

export async function download(name: string) {
  const response = await request("GET", objectPath(name), { timeout: 5 * 60_000 });
  return Buffer.from(await response.arrayBuffer());
}

// newest first
export async function listStored(): Promise<Stored[]> {
  const { prefix } = settings();
  const stored: Stored[] = [];
  let after = "";
  for (;;) {
    const query = new URLSearchParams({ "list-type": "2", prefix, ...(after && { "start-after": after }) });
    const xml = await (await request("GET", `?${query}`)).text();
    const objects = xml.match(/<Contents>[\s\S]*?<\/Contents>/g) ?? [];
    for (const object of objects) {
      after = tag(object, "Key");
      const name = after.slice(prefix.length);
      if (after.startsWith(prefix) && NAME.test(name)) stored.push({ name, at: timeOf(name), bytes: Number(tag(object, "Size")) });
    }
    if (!objects.length || tag(xml, "IsTruncated") !== "true") return stored.reverse();
  }
}

// a busy evening of saves shouldn't push out last week, so the last one of each day counts separately
export function expired(newestFirst: Stored[], keep: number) {
  const days = new Set<string>();
  return newestFirst.filter(({ name }, i) => {
    const day = name.match(NAME)![1];
    const lastOfDay = !days.has(day) && days.size < keep;
    if (lastOfDay) days.add(day);
    return i >= keep && !lastOfDay;
  });
}

export async function prune() {
  const keep = Math.max(1, Math.floor(Number(process.env.R2_KEEP)) || 30);
  for (const { name } of expired(await listStored(), keep)) await request("DELETE", objectPath(name));
}
