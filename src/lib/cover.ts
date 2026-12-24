// a project's cover image, stored as json in projects.cover. shared by server and client

export type Cover = {
  // off keeps the image but shows the project without it
  on: boolean;
  // an uploaded image, /media/…
  url: string;
  // the point that stays in view however it's cropped, in percent
  x: number;
  y: number;
};

export const noCover: Cover = { on: false, url: "", x: 50, y: 50 };

export const coverUrl = /^\/media\/[a-z0-9]+-\d+x\d+\.[a-z]+$/;

const percent = (value: unknown) =>
  typeof value === "number" && value >= 0 && value <= 100 ? Math.round(value) : 50;

export function parseCover(value: string): Cover {
  try {
    const { on, url, x, y } = JSON.parse(value || "{}") as Record<string, unknown>;
    return {
      on: on === true,
      url: typeof url === "string" && coverUrl.test(url) ? url : "",
      x: percent(x),
      y: percent(y),
    };
  } catch {
    return noCover;
  }
}

// empty when there's nothing to keep
export const writeCover = ({ on, url, x, y }: Cover) => (on || url ? JSON.stringify({ on, url, x, y }) : "");

// the cover to show, or null when it's off or has no image yet
export function coverOf(project: { cover: string }) {
  const cover = parseCover(project.cover);
  return cover.on && cover.url ? cover : null;
}
