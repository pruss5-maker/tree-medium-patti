// Chooses the spread for a Tarot of the Grove reading: Claude Opus 5.5 reads the person's question
// (or knows they are holding it silently) and picks 3, 4 or 5 cards. Nothing is stored except a
// gentle per-connection rate limit. If anything goes wrong, the page picks a spread itself.
const Anthropic = require("@anthropic-ai/sdk");
const { ready, redis, clientIp, ownerPass } = require("./_store");

const CHOICES = ["three", "triple", "crossroads", "grove"];
const PER_HOUR = 30; // spread choices per internet connection per hour, a backstop for the spend

const SYSTEM = `You choose the tarot spread for Tarot of the Grove, the free tarot reading on the website of Patti, a tree medium who hears the voices of the trees. Pick the one spread that best fits the person's question:

- "three": Past · Present · Future (3 cards). For how a situation has unfolded and where it is heading.
- "triple": Hecate's Triple Moon (3 cards: the spark, what to nurture, the wisdom). For growth, creativity, self-discovery and inner work.
- "crossroads": Hecate's Crossroads (4 cards: where you stand, the left road, the right road, the key). For a choice between two paths or options.
- "grove": The Grove (5 cards on one tree: roots, trunk, what to release, what is growing, the crown). For deep, layered or life-direction questions.

If they are holding their question silently, choose by intuition, favoring "three" or "grove". Reply only with the JSON.`;

const SCHEMA = {
  type: "object",
  properties: { spread: { type: "string", enum: CHOICES } },
  required: ["spread"],
  additionalProperties: false,
};

const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.end(JSON.stringify(body));
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return reply(res, 405, { ok: false });
  const origin = String(req.headers.origin || "");
  if (origin && !/^https:\/\/treemedium(-[a-z0-9-]+)?\.vercel\.app$|^http:\/\/localhost(:\d+)?$/.test(origin)) {
    return reply(res, 403, { ok: false });
  }
  if (!process.env.ANTHROPIC_API_KEY || !ready()) return reply(res, 503, { ok: false });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  const question = clean(body.question, 200);
  const silent = body.silent === true;

  const ip = clientIp(req);
  const pass = await ownerPass(req, ip);
  if (pass.locked) return reply(res, 429, { ok: false, message: "Too many wrong passwords. Try again in 15 minutes." });
  if (!pass.ok) {
    try {
      const [, tries] = await redis([["SET", `limit:spread:${ip}`, 0, "EX", 3600, "NX"], ["INCR", `limit:spread:${ip}`]]);
      if (tries > PER_HOUR) return reply(res, 429, { ok: false });
    } catch {
      return reply(res, 503, { ok: false });
    }
  }

  const ask = question
    ? `Their question, in their own words:\n<question>${question}</question>`
    : silent ? "They are holding their question silently in their heart." : "They didn't ask a question; they came to listen.";

  try {
    const client = new Anthropic();
    const message = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // if Opus declines, Anthropic retries on its recommended model
      system: SYSTEM,
      messages: [{ role: "user", content: ask }],
    }, { timeout: 15000, maxRetries: 1 });
    if (message.stop_reason === "refusal") return reply(res, 422, { ok: false });
    const text = message.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const spread = JSON.parse(text).spread;
    if (!CHOICES.includes(spread)) return reply(res, 502, { ok: false });
    return reply(res, 200, { ok: true, spread });
  } catch (err) {
    console.error("spread failed:", err && (err.status || ""), err && err.message);
    return reply(res, 502, { ok: false });
  }
};
