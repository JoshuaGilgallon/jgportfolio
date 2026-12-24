import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

// images uploaded in the editor. a file never changes, so browsers can keep it for good
export async function GET(_request: Request, { params }: RouteContext<"/media/[file]">) {
  const { file } = await params;
  const { type, data } = schema.media;
  const [row] = await db.select({ type, data }).from(schema.media).where(eq(schema.media.file, file)).limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.type,
      "Content-Length": String(row.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
