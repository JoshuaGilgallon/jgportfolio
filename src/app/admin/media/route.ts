import { randomBytes } from "node:crypto";
import { auth } from "@/auth";
import { db, schema } from "@/lib/db";

// image uploads from the writing editor. lib/session redirects, a fetch wants a status

const MAX_BYTES = 4 * 1024 * 1024;

const ascii = (data: Buffer, from: number, to: number) => data.toString("latin1", from, to);

// goes by the file's own first bytes, not what the request says it is. no svg, it can carry scripts
function sniff(data: Buffer) {
  if (data.length < 12) return null;
  if (ascii(data, 0, 4) === "RIFF" && ascii(data, 8, 12) === "WEBP") return { type: "image/webp", extension: "webp" };
  if (ascii(data, 0, 8) === "\x89PNG\r\n\x1a\n") return { type: "image/png", extension: "png" };
  if (ascii(data, 0, 3) === "\xff\xd8\xff") return { type: "image/jpeg", extension: "jpg" };
  if (ascii(data, 0, 4) === "GIF8") return { type: "image/gif", extension: "gif" };
  return null;
}

const edge = (value: string | null) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 20_000 ? n : null;
};

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "You’ve been signed out. Sign in again in another tab, then retry." }, { status: 401 });
  // a server action checks this itself, a route doesn't
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ error: "Not allowed." }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const width = edge(searchParams.get("w"));
  const height = edge(searchParams.get("h"));
  if (!width || !height) return Response.json({ error: "That image has no size." }, { status: 400 });
  if (Number(request.headers.get("content-length")) > MAX_BYTES) {
    return Response.json({ error: "That image is over 4 MB." }, { status: 413 });
  }

  const data = Buffer.from(await request.arrayBuffer());
  if (data.length > MAX_BYTES) return Response.json({ error: "That image is over 4 MB." }, { status: 413 });
  const kind = sniff(data);
  if (!kind) return Response.json({ error: "Use a PNG, JPEG, WebP or GIF image." }, { status: 415 });

  const file = `${randomBytes(8).toString("hex")}-${width}x${height}.${kind.extension}`;
  try {
    await db.insert(schema.media).values({
      file,
      name: (searchParams.get("name") ?? "").slice(0, 120),
      type: kind.type,
      bytes: data.length,
      data,
    });
  } catch (error) {
    console.error("[admin] upload failed", error);
    return Response.json({ error: "Couldn’t store that image. Try again." }, { status: 500 });
  }
  return Response.json({ url: `/media/${file}` });
}
