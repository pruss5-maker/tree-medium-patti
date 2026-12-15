// Shared helpers for the weekly lists. Files starting with "_" are not public routes on Vercel.
// Storage: Upstash Redis (free), connected to this project in the Vercel dashboard (Storage tab).
const crypto = require("crypto");

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const KEEP_SECONDS = 180 * 24 * 60 * 60; // weekly lists are kept for about six months

const ready = () => Boolean(REDIS_URL && REDIS_TOKEN);

// Run several Redis commands in one request; returns each command's result.
async function redis(commands) {
  const response = await fetch(`${REDIS_URL.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!response.ok) throw new Error(`storage ${response.status}`);
  const results = await response.json();
  return results.map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

// Today's date in Pacific Time, Patti's time zone.
function pacificToday() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" })
      .formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return { y: +parts.year, m: +parts.month, d: +parts.day, dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday) };
}

// The week a list belongs to, as "YYYY-MM-DD": the clearing's Wednesday, or for the drawing
// the Sunday right after its Sunday-through-Saturday week.
// New entries made on the day itself go to the following week (that day's list is closed);
// Patti's private page shows that day's list on the day itself.
function weekFor(kind, { includeToday = false } = {}) {
  const t = pacificToday();
  const target = kind === "drawing" ? 0 : 3;
  let add = (target - t.dow + 7) % 7;
  if (add === 0 && !includeToday) add = 7;
  return new Date(Date.UTC(t.y, t.m - 1, t.d + add)).toISOString().slice(0, 10);
}

const clientIp = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.end(JSON.stringify(body));
}

function passwordMatches(given) {
  const expected = process.env.NAMES_PASSWORD || "";
  if (!expected || typeof given !== "string") return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

// Owner pass (Patti and Korey): the /names password sent as "x-owner-pass" skips the tarot limits.
// Wrong guesses count toward the same 10-tries-per-15-minutes lock as /names.
async function ownerPass(req, ip) {
  const given = req.headers["x-owner-pass"];
  if (!given) return { ok: false, locked: false };
  try {
    const [fails] = await redis([["GET", `fails:${ip}`]]);
    if (Number(fails) >= 10) return { ok: false, locked: true };
    if (passwordMatches(given)) return { ok: true, locked: false };
    await redis([["INCR", `fails:${ip}`], ["EXPIRE", `fails:${ip}`, 900]]);
  } catch { /* storage down: treat as a normal visitor */ }
  return { ok: false, locked: false };
}

module.exports = { ready, redis, weekFor, clientIp, send, passwordMatches, ownerPass, KEEP_SECONDS };
