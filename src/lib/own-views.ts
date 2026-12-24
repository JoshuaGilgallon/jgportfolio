// whether this browser's own visits count. admin turns it off, so josh isn't in the numbers
const KEY = "count-views";

// storage can be blocked, which counts as a normal visitor
export function ownViews(): "on" | "off" | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "on" || value === "off" ? value : null;
  } catch {
    return null;
  }
}

export function setOwnViews(value: "on" | "off") {
  try {
    localStorage.setItem(KEY, value);
  } catch {}
}
