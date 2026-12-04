// Saves one entry from /clearing (Wednesday Clearing), /win (free reading drawing),
// or /reading (a free reading request, kept in one ongoing list until Patti clears it).
const { ready, redis, weekFor, clientIp, send, KEEP_SECONDS } = require("./_store");

const clean = (v, max) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const NAME = /^[\p{L}][\p{L}'’.\- ]{0,29}$/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  const kind = body.kind;
  if (kind !== "clearing" && kind !== "drawing" && kind !== "request") return send(res, 400, { ok: false, message: "Unknown list." });
  if (body.website) return send(res, 200, { ok: true }); // hidden field only bots fill in
  if (!ready()) return send(res, 503, { ok: false, message: "Storage isn't connected yet." });

  const first = clean(body.first, 30);
  const email = clean(body.email, 120).toLowerCase();
  if (!NAME.test(first)) return send(res, 400, { ok: false, message: "Please add a first name." });
  if (email && !EMAIL.test(email)) return send(res, 400, { ok: false, message: "Please check the email address." });

  const entry = { first, at: new Date().toISOString() };
  if (kind === "drawing" || kind === "request") {
    const initial = clean(body.initial, 2).replace(/\.$/, "").toLocaleUpperCase("en-US");
    if (!/^\p{L}$/u.test(initial)) return send(res, 400, { ok: false, message: "Please add the first letter of your last name." });
    if (!email) return send(res, 400, { ok: false, message: "Please add your email address." });
    if (body.agree !== true) return send(res, 400, { ok: false, message: kind === "request" ? "Please tick the box to send your request." : "Please tick the box to enter." });
    Object.assign(entry, { initial, email });
  } else {
    const wish = clean(body.wish, 200);
    if (wish) entry.wish = wish;
    if (email) entry.email = email;
  }

  const ip = clientIp(req);
  try {
    // A gentle limit: 20 entries an hour from one connection.
    const [, tries] = await redis([["SET", `limit:${ip}`, 0, "EX", 3600, "NX"], ["INCR", `limit:${ip}`]]);
    if (tries > 20) return send(res, 429, { ok: false, message: "That’s a lot of names at once. Please try again in an hour." });

    if (kind === "request") {
      // One open request per email; once Patti clears it, that email can ask again.
      const [isNew] = await redis([["SADD", "request-emails", email]]);
      if (!isNew) return send(res, 200, { ok: true, repeat: true });
      await redis([["RPUSH", "requests", JSON.stringify(entry)]]);
      return send(res, 200, { ok: true });
    }

    const week = weekFor(kind);

    if (kind === "drawing") {
      // One entry per email address per week; a repeat is welcomed but not counted twice.
      const [isNew] = await redis([["SADD", `drawing-emails:${week}`, email], ["EXPIRE", `drawing-emails:${week}`, KEEP_SECONDS]]);
      if (!isNew) return send(res, 200, { ok: true, week, repeat: true });
    }
    await redis([
      ["RPUSH", `${kind}:${week}`, JSON.stringify(entry)],
      ["EXPIRE", `${kind}:${week}`, KEEP_SECONDS],
      ["SADD", `weeks:${kind}`, week],
    ]);
    return send(res, 200, { ok: true, week });
  } catch {
    return send(res, 502, { ok: false, message: "Couldn’t save right now." });
  }
};
