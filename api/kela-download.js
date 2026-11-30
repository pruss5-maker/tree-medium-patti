// KELA 2027 downloads, for paid buyers only.
//
// Stripe sends buyers to /kela-download?session_id=cs_... after checkout. This endpoint asks Stripe
// whether that checkout was paid and which product it was, then hands out the files from the
// private folder (never served publicly). Each order gets a time window and a download limit, and
// every download is logged so Patti can spot an order link that is being passed around.
//
// Needs in Vercel: STRIPE_RESTRICTED_KEY (read-only "Checkout Sessions: Read") plus the Redis
// storage already connected for the weekly lists.
//
//   GET /api/kela-download?session_id=cs_...            -> JSON: is this order valid, what's left
//   GET /api/kela-download?session_id=cs_...&file=gold  -> the file itself (gold | black | zip)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ready, redis, clientIp, send } = require("./_store");

const DAYS_OPEN = 14;
const MAX_DOWNLOADS = 10;
const SESSION = /^cs_(live|test)_[A-Za-z0-9]{10,250}$/;
const FILES_DIR = path.join(process.cwd(), "private", "kela-2027");

const PRODUCTS = {
  calendar: {
    title: "KELA 2027 Calendar",
    files: {
      gold: ["KELA-2027-Calendar-Gold.pdf", "application/pdf", "Gold edition (PDF)"],
      black: ["KELA-2027-Calendar-Black-Ink.pdf", "application/pdf", "Black-Ink edition (PDF)"],
      zip: ["KELA-2027-Calendar.zip", "application/zip", "Both editions (zip)"],
    },
  },
  planner: {
    title: "KELA 2027 Calendar & Weekly Planner",
    files: {
      gold: ["KELA-2027-Calendar-Weekly-Planner-Gold.pdf", "application/pdf", "Gold edition (PDF)"],
      black: ["KELA-2027-Calendar-Weekly-Planner-Black-Ink.pdf", "application/pdf", "Black-Ink edition (PDF)"],
      zip: ["KELA-2027-Calendar-and-Weekly-Planner.zip", "application/zip", "Both editions (zip)"],
    },
  },
};

const hashIp = (ip) => crypto.createHash("sha256").update(`kela:${ip}`).digest("hex").slice(0, 12);

// Ask Stripe about the checkout. Returns { product, created } or a reason it isn't valid.
async function lookUpOrder(sessionId) {
  const url = `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=line_items`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${process.env.STRIPE_RESTRICTED_KEY}` } });
  if (response.status === 404) return { reason: "unknown" };
  if (!response.ok) throw new Error(`stripe ${response.status}`);
  const s = await response.json();
  if (!["paid", "no_payment_required"].includes(s.payment_status)) return { reason: "unpaid" };
  const names = ((s.line_items && s.line_items.data) || []).map((li) => li.description || "").join(" ");
  // Stripe product names may say "Calendar" or "Calender"
  const product = /planner/i.test(names) ? "planner" : /calend[ae]r|kela/i.test(names) ? "calendar" : null;
  if (!product) return { reason: "other" };
  return { product, created: s.created };
}

module.exports = async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { ok: false });
  const q = req.query || {};
  const sessionId = String(q.session_id || "");
  const ip = clientIp(req);

  if (!SESSION.test(sessionId)) return send(res, 400, { ok: false, reason: "missing" });
  if (!process.env.STRIPE_RESTRICTED_KEY || !ready()) return send(res, 503, { ok: false, reason: "setup" });

  try {
    // slow down anyone guessing order codes
    const [fails] = await redis([["GET", `kela:fails:${ip}`]]);
    if (Number(fails) >= 20) return send(res, 429, { ok: false, reason: "busy" });

    // verified orders are remembered, so Stripe is only asked once per order
    const orderKey = `kela:order:${sessionId}`;
    const [cached] = await redis([["GET", orderKey]]);
    let order = cached ? JSON.parse(cached) : null;
    if (!order) {
      const found = await lookUpOrder(sessionId);
      if (!found.product) {
        await redis([["INCR", `kela:fails:${ip}`], ["EXPIRE", `kela:fails:${ip}`, 3600]]);
        return send(res, 403, { ok: false, reason: found.reason });
      }
      order = { product: found.product, created: found.created };
      await redis([["SET", orderKey, JSON.stringify(order), "EX", 120 * 24 * 3600]]);
    }

    const product = PRODUCTS[order.product];
    const expiresAt = (order.created + DAYS_OPEN * 24 * 3600) * 1000;
    const countKey = `kela:count:${sessionId}`;
    const [usedRaw] = await redis([["GET", countKey]]);
    const used = Number(usedRaw) || 0;
    const base = { product: order.product, title: product.title, expiresAt, limit: MAX_DOWNLOADS };

    if (Date.now() > expiresAt) return send(res, 410, { ok: false, reason: "expired", ...base });
    if (used >= MAX_DOWNLOADS) return send(res, 410, { ok: false, reason: "limit", ...base });

    const fileKey = String(q.file || "");
    if (!fileKey) {
      const files = Object.entries(product.files).map(([key, f]) => ({ key, label: f[2] }));
      return send(res, 200, { ok: true, ...base, remaining: MAX_DOWNLOADS - used, files });
    }

    const file = product.files[fileKey];
    if (!file) return send(res, 404, { ok: false, reason: "file" });

    // count and log this download (Patti can review these on /kela-orders)
    const now = Date.now();
    const iph = hashIp(ip);
    const [, , , ipCount, count] = await redis([
      ["INCR", countKey],
      ["SADD", `kela:ips:${sessionId}`, iph],
      ["EXPIRE", `kela:ips:${sessionId}`, 120 * 24 * 3600],
      ["SCARD", `kela:ips:${sessionId}`],
      ["GET", countKey],
    ]);
    const [prev] = await redis([["HGET", "kela:orders", sessionId]]);
    const summary = prev ? JSON.parse(prev) : { product: order.product, bought: order.created * 1000, first: now };
    Object.assign(summary, { downloads: Number(count), places: Number(ipCount), last: now });
    await redis([
      ["HSET", "kela:orders", sessionId, JSON.stringify(summary)],
      ["EXPIRE", countKey, 120 * 24 * 3600],
    ]);

    const body = fs.readFileSync(path.join(FILES_DIR, order.product, file[0]));
    res.statusCode = 200;
    res.setHeader("Content-Type", file[1]);
    res.setHeader("Content-Length", body.length);
    res.setHeader("Content-Disposition", `attachment; filename="${file[0]}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    return res.end(body);
  } catch {
    return send(res, 502, { ok: false, reason: "error" });
  }
};
