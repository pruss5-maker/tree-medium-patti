// Patti's private view of KELA 2027 download activity, for /kela-orders.
// Uses the same NAMES_PASSWORD as the weekly lists.
const { ready, redis, clientIp, send, passwordMatches } = require("./_store");

module.exports = async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { ok: false });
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
    const [flat] = await redis([["HGETALL", "kela:orders"]]);
    const orders = [];
    for (let i = 0; i + 1 < (flat || []).length; i += 2) {
      try {
        const o = JSON.parse(flat[i + 1]);
        orders.push({ code: flat[i].slice(-8), ...o });
      } catch { /* skip */ }
    }
    orders.sort((a, b) => (b.last || 0) - (a.last || 0));
    return send(res, 200, { ok: true, keySet: Boolean(process.env.STRIPE_RESTRICTED_KEY), orders });
  } catch {
    return send(res, 502, { ok: false, message: "Couldn’t load the downloads right now." });
  }
};
