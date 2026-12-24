import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cardSize } from "./link-preview";
import { site } from "./site";

// the picture on a pasted link

const font = (weight: 400 | 600) =>
  readFile(join(process.cwd(), `src/assets/fonts/instrument-sans-latin-${weight}-normal.woff`));

const LOGO_TIMEOUT = 3000;
const LOGO_MAX_BYTES = 2_000_000;
const LOGO_SIZE = 120;

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text);

// only the kinds the renderer can draw, as a data url
async function loadLogo(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LOGO_TIMEOUT) });
    const type = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!response.ok || !["image/png", "image/jpeg", "image/svg+xml"].includes(type)) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length > LOGO_MAX_BYTES ? null : `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

type Card = { title: string; summary: string; detail: string; logoUrl?: string };

async function draw({ title, summary, detail }: Card, logo: string | null) {
  const [regular, semibold] = await Promise.all([font(400), font(600)]);
  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "80px 88px 72px",
          background: "#ffffff",
          color: "#1d1d1f",
          fontFamily: "Instrument Sans",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          {logo && (
            <div
              style={{
                display: "flex",
                width: LOGO_SIZE,
                height: LOGO_SIZE,
                marginBottom: 40,
                borderRadius: 28,
                overflow: "hidden",
                background: "#e8e8ed",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="" width={LOGO_SIZE} height={LOGO_SIZE} style={{ objectFit: "cover" }} />
            </div>
          )}
          <div
            style={{
              display: "block",
              fontSize: title.length > 40 ? 68 : 84,
              fontWeight: 600,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              lineClamp: logo ? 2 : 3,
              textWrap: "balance",
            }}
          >
            {title}
          </div>
          {summary && (
            <div style={{ display: "block", marginTop: 24, fontSize: 36, lineHeight: 1.35, color: "#6e6e73", lineClamp: 2 }}>
              {clip(summary, 180)}
            </div>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28 }}>
          <span style={{ fontWeight: 600 }}>{site.fullName}</span>
          <span style={{ color: "#86868b" }}>{detail}</span>
        </div>
      </div>
    ),
    {
      ...cardSize,
      fonts: [
        { name: "Instrument Sans", data: regular, weight: 400 },
        { name: "Instrument Sans", data: semibold, weight: 600 },
      ],
    },
  );
  // drawn while it's read, so a logo that can't be drawn throws here
  return image.arrayBuffer();
}

export async function cardImage(card: Card) {
  const logo = card.logoUrl ? await loadLogo(card.logoUrl) : null;
  if (!logo) return draw(card, null);
  return draw(card, logo).catch(() => draw(card, null));
}

export const cardResponse = (image: ArrayBuffer | null) =>
  image
    ? new Response(image, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } })
    : new Response("Not found", { status: 404 });
