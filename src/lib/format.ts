const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const longDateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const formatDate = (date: Date) => dateFormat.format(date);
export const formatLongDate = (date: Date) => longDateFormat.format(date);
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

const agoFormat = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });

// "2 hours ago", so it reads the same in any time zone
export function timeAgo(date: Date) {
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return agoFormat.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return agoFormat.format(-hours, "hour");
  const days = Math.floor(hours / 24);
  if (days < 60) return agoFormat.format(-days, "day");
  return days < 730 ? agoFormat.format(-Math.floor(days / 30), "month") : agoFormat.format(-Math.floor(days / 365), "year");
}

export function splitTags(tags: string) {
  return tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export function readingTime(markdown: string) {
  const words = markdown.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
