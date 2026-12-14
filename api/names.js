// Patti's private weekly lists, for /names. Needs the NAMES_PASSWORD set in Vercel.
const { ready, redis, weekFor, clientIp, send, passwordMatches } = require("./_store");

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const parse = (rows) => (rows || []).map((r) => { try { return JSON.parse(r); } catch { return null; } }).filter(Boolean);

module.exports = async (req, res) => {
  if (req.method !== "GET" && req.method !== "POST") return send(res, 405, { ok: false });
  if (!process.env.NAMES_PASSWORD) return send(res, 503, { ok: false, message: "The password hasn't been set in Vercel yet." });
  if (!ready()) return send(res, 503, { ok: false, message: "Storage isn't connected yet." });

  const ip = clientIp(req);
  try {
    const [fails] = await redis([["GET", `fails:${ip}`]]);
    if (Number(fails) >= 10) return send(res, 429, { ok: false, message: "Too many wrong passwords. Try again in 15 minutes." });
    if (!passwordMatches(req.headers["x-names-password"])) {
      await redis([["INCR", `fails:${ip}`], ["EXPIRE", `fails:${ip}`, 900]]);
      return send(res, 401, { ok: false, message: "That password isn’t right." });
    }

    if (req.method === "POST") return await change(req, res);

    const q = req.query || {};
    const clearingWeek = DAY.test(q.clearing || "") ? q.clearing : weekFor("clearing", { includeToday: true });
    const drawingWeek = DAY.test(q.drawing || "") ? q.drawing : weekFor("drawing", { includeToday: true });
    const [clearing, drawing, clearingWeeks, drawingWeeks, requests, sessions] = await redis([
      ["LRANGE", `clearing:${clearingWeek}`, 0, -1],
      ["LRANGE", `drawing:${drawingWeek}`, 0, -1],
      ["SMEMBERS", "weeks:clearing"],
      ["SMEMBERS", "weeks:drawing"],
      ["LRANGE", "requests", 0, -1],
      ["LRANGE", "sessions", 0, -1],
    ]);
    const weeks = (list, current) => [...new Set([...(list || []), current])].sort().reverse();
    return send(res, 200, {
      ok: true,
      clearing: { week: clearingWeek, entries: parse(clearing), weeks: weeks(clearingWeeks, clearingWeek) },
      drawing: { week: drawingWeek, entries: parse(drawing), weeks: weeks(drawingWeeks, drawingWeek) },
      request: { entries: parse(requests) },
      session: { entries: parse(sessions) },
    });
  } catch {
    return send(res, 502, { ok: false, message: "Couldn’t load the lists right now." });
  }
};

// Patti clears the names she has checked off, from the Clearing, Drawing, or Reading requests list.
// Removed drawing entrants can enter again, so their email comes off that week's one-entry-per-week list too.
// The same goes for reading requests: once cleared, that email can ask for another reading.
async function change(req, res) {
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  if (body.kind === "session") {
    const entries = Array.isArray(body.entries) ? body.entries.filter((e) => e && typeof e === "object").slice(0, 500) : [];
    if (body.action !== "remove" || !entries.length) return send(res, 400, { ok: false, message: "Unknown change." });
    const removed = await redis(entries.map((e) => ["LREM", "sessions", 1, JSON.stringify(e)]));
    return send(res, 200, { ok: true, removed: removed.filter(Boolean).length });
  }
  if (body.kind === "request") {
    const entries = Array.isArray(body.entries) ? body.entries.filter((e) => e && typeof e === "object").slice(0, 500) : [];
    if (body.action !== "remove" || !entries.length) return send(res, 400, { ok: false, message: "Unknown change." });
    const removed = await redis(entries.map((e) => ["LREM", "requests", 1, JSON.stringify(e)]));
    const gone = entries.filter((e, i) => removed[i] && typeof e.email === "string").map((e) => ["SREM", "request-emails", e.email]);
    if (gone.length) await redis(gone);
    return send(res, 200, { ok: true, removed: removed.filter(Boolean).length });
  }
  const week = body.week;
  if (!DAY.test(week || "")) return send(res, 400, { ok: false, message: "Unknown week." });
  const kind = body.kind;
  if (kind !== "clearing" && kind !== "drawing") return send(res, 400, { ok: false, message: "Unknown list." });
  const list = `${kind}:${week}`, emails = `drawing-emails:${week}`;
  const entries = Array.isArray(body.entries) ? body.entries.filter((e) => e && typeof e === "object").slice(0, 500) : [];
  if (body.action === "remove" && entries.length) {
    const removed = await redis(entries.map((e) => ["LREM", list, 1, JSON.stringify(e)]));
    const gone = entries.filter((e, i) => kind === "drawing" && removed[i] && typeof e.email === "string").map((e) => ["SREM", emails, e.email]);
    if (gone.length) await redis(gone);
    return send(res, 200, { ok: true, removed: removed.filter(Boolean).length });
  }
  return send(res, 400, { ok: false, message: "Unknown change." });
}
