import { userAgent } from "next/server";
import { z } from "zod";
import { recordView } from "@/lib/views";

// page views from components/view-counter.tsx. anyone can post here, so it only
// takes real pages, and nothing about who sent it is kept

const MAX_BODY = 2048;
// for the whole site. keeps a flood off the database without looking at addresses
const WINDOW_MS = 60 * 1000;
const PER_WINDOW = 600;

let count = 0;
let resetAt = 0;

function allow() {
  const now = Date.now();
  if (now >= resetAt) {
    count = 0;
    resetAt = now + WINDOW_MS;
  }
  count += 1;
  return count <= PER_WINDOW;
}

const bodySchema = z.object({ path: z.string().max(200), source: z.string().max(500) });

function parse(text: string) {
  try {
    return bodySchema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}

export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return done;
  if (Number(request.headers.get("content-length")) > MAX_BODY) return done;
  if (userAgent(request).isBot || !allow()) return done;

  const view = parse(await request.text());
  if (!view) return done;
  try {
    await recordView(view.path, view.source);
  } catch (error) {
    console.error("[stats] couldn’t count a view", error);
  }
  return done;
}
