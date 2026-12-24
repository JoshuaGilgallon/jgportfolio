import "server-only";

// in memory, only works for a single instance. a restart clears it
const WINDOW_MS = 15 * 60 * 1000;
const PER_IP = 5;
const PER_DEVICE = 10;
const STRANGERS = 30;

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

function hit(key: string, limit: number, now: number) {
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

// a browser that has signed in before gets its own limit, so strangers
// using theirs up can't lock it out
export function allowSignInAttempt(ip: string, device: string | null) {
  const now = Date.now();
  if (buckets.size > 10_000) {
    for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
  }
  if (device) return hit(`device:${device}`, PER_DEVICE, now);
  // the ip goes first, so one blocked address can't use up the shared limit
  return hit(`ip:${ip}`, PER_IP, now) && hit("strangers", STRANGERS, now);
}

export function clearSignInAttempts(ip: string, device: string | null) {
  buckets.delete(device ? `device:${device}` : `ip:${ip}`);
}
