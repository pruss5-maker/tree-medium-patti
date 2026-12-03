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
    const [clearing, drawing, clearingWeeks, drawingWeeks] = await redis([
      ["LRANGE", `clearing:${clearingWeek}`, 0, -1],
      ["LRANGE", `drawing:${drawingWeek}`, 0, -1],
      ["SMEMBERS", "weeks:clearing"],
      ["SMEMBERS", "weeks:drawing"],
    ]);
    const weeks = (list, current) => [...new Set([...(list || []), current])].sort().reverse();
    return send(res, 200, {
      ok: true,
      clearing: { week: clearingWeek, entries: parse(clearing), weeks: weeks(clearingWeeks, clearingWeek) },
      drawing: { week: drawingWeek, entries: parse(drawing), weeks: weeks(drawingWeeks, drawingWeek) },
    });
  } catch {
    return send(res, 502, { ok: false, message: "Couldn’t load the lists right now." });
  }
};

// Patti marks a drawing entry done (removes it) or clears a whole week's drawing list.
// Removed people can enter again, so their email comes off that week's one-entry-per-week list too.
async function change(req, res) {
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  const week = body.week;
  if (!DAY.test(week || "")) return send(res, 400, { ok: false, message: "Unknown week." });
  const list = `drawing:${week}`, emails = `drawing-emails:${week}`;
  if (body.action === "clear") {
    await redis([["DEL", list], ["DEL", emails]]);
    return send(res, 200, { ok: true });
  }
  if (body.action === "remove" && body.entry && typeof body.entry === "object") {
    const [removed] = await redis([["LREM", list, 1, JSON.stringify(body.entry)]]);
    if (removed && body.entry.email) await redis([["SREM", emails, body.entry.email]]);
    return send(res, 200, { ok: true, removed });
  }
  return send(res, 400, { ok: false, message: "Unknown change." });
}
