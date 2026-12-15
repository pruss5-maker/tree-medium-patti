/* Tarot of the Grove — a full-screen reading.
   Ask → choose a spread → the deck shuffles and fans out → you pick your cards → turn them → the whole reading. */
const $ = (id) => document.getElementById(id);
const JOURNAL_KEY = "hecate-grove-journal";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? Math.min(ms, 60) : ms));
const grove = $("main");
const table = $("table");

// ---------- helpers ----------
function randInt(max) { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % max; }
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
const ROMAN = ["0","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"];
const shortPos = (p) => p.split(/ — |: /)[0];
const clamp = (min, v, max) => Math.max(min, Math.min(v, max));

function cardNum(card) {
  if (card.arcana === "Major") return ROMAN[card.number];
  if (card.number === 1) return "Ace";
  if (card.number <= 10) return ROMAN[card.number];
  return card.rank;
}
function faceHTML(card, reversed) {
  const suit = card.arcana === "Major" ? "Major" : card.suit;
  return `<div class="face suit-${suit}${reversed ? " reversed" : ""}"><div class="face-body">
    <span class="fc-num">${cardNum(card)}</span>
    <span class="fc-halo"><span class="fc-glyph">${card.glyph}&#xFE0E;</span></span>
    <span class="fc-name">${esc(card.name)}</span></div></div>`;
}

// ---------- spreads ----------
const SPREAD_INFO = {
  single:     { name: "One card",                desc: "A single message to carry today." },
  three:      { name: "Past · Present · Future", desc: "Where you’ve been, and where it leads." },
  triple:     { name: "Hecate’s Triple Moon",    desc: "Maiden, Mother, Crone: spark, nurture, wisdom." },
  crossroads: { name: "Hecate’s Crossroads",     desc: "For a choice between two roads." },
  grove:      { name: "The Grove",               desc: "Five cards on one tree, from roots to crown." },
  tree:       { name: "The Tree of Life",        desc: "Ten cards on the ten spheres. A deep reading." }
};
// [column, first half-row]; each card spans two half-rows
const LAYOUTS = {
  single:     { cols: 1, rows: 2,  at: [[1, 1]], paths: [] },
  three:      { cols: 3, rows: 2,  at: [[1, 1], [2, 1], [3, 1]], paths: [[0, 1], [1, 2]] },
  triple:     { cols: 3, rows: 2,  at: [[1, 1], [2, 1], [3, 1]], paths: [[0, 1], [1, 2]] },
  crossroads: { cols: 3, rows: 5,  at: [[2, 4], [1, 2], [3, 2], [2, 1]], paths: [[0, 1], [0, 2], [1, 3], [2, 3]] },
  grove:      { cols: 3, rows: 8,  at: [[2, 7], [2, 5], [1, 3], [3, 3], [2, 1]], paths: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4]] },
  tree:       { cols: 3, rows: 11, at: [[2, 1], [3, 2], [1, 2], [3, 4], [1, 4], [2, 5], [3, 7], [1, 7], [2, 8], [2, 10]],
                paths: [[0,1],[0,2],[1,2],[0,5],[1,3],[2,4],[1,5],[2,5],[3,4],[3,5],[4,5],[3,6],[4,7],[5,6],[5,7],[6,7],[6,8],[7,8],[5,8],[8,9],[6,9],[7,9]] }
};

function diagramSVG(key) {
  const lay = LAYOUTS[key], w = 12, h = 19, gx = 6, half = 10.5;
  const pos = lay.at.map(([c, r]) => ({ x: (c - 1) * (w + gx), y: (r - 1) * half }));
  const W = lay.cols * w + (lay.cols - 1) * gx, H = (lay.rows / 2 - 1) * 2 * half + h + (lay.rows % 2 ? half : 0);
  const lines = lay.paths.map(([a, b]) => `<line x1="${pos[a].x + w / 2}" y1="${pos[a].y + h / 2}" x2="${pos[b].x + w / 2}" y2="${pos[b].y + h / 2}"/>`).join("");
  const rects = pos.map((p) => `<rect x="${p.x}" y="${p.y}" width="${w}" height="${h}"/>`).join("");
  const VH = Math.max(H, h) + 2, VW = W + 2, k = Math.min(1.9, 96 / VH, 130 / VW);
  return `<span class="so-art"><svg viewBox="-1 -1 ${VW} ${VH}" width="${Math.round(VW * k)}" height="${Math.round(VH * k)}" aria-hidden="true">${lines}${rects}</svg></span>`;
}

function renderSpreadOptions() {
  $("spreadOptions").innerHTML = Object.keys(LAYOUTS).map((key, i) => {
    const n = SPREADS[key].positions.length;
    return `<button class="spread-opt" type="button" role="listitem" data-key="${key}" style="animation-delay:${0.08 * i}s">
      ${diagramSVG(key)}
      <span class="so-count">${n} ${n === 1 ? "card" : "cards"}</span>
      <span class="so-name">${SPREAD_INFO[key].name}</span>
      <span class="so-desc">${SPREAD_INFO[key].desc}</span>
    </button>`;
  }).join("");
  $("spreadOptions").querySelectorAll(".spread-opt").forEach((b) => b.addEventListener("click", () => startTable(b.dataset.key)));
}

// ---------- scenes and veils ----------
let scene = "ask";
async function go(next) {
  if (next === scene) return;
  const from = document.querySelector(`[data-panel="${scene}"]`);
  const to = document.querySelector(`[data-panel="${next}"]`);
  from.classList.remove("in");
  scene = next;
  grove.dataset.scene = next;
  await wait(380);
  from.hidden = true;
  to.hidden = false;
  to.offsetHeight;
  to.classList.add("in");
  if (next === "ask") setTimeout(() => $("intention").focus({ preventScroll: true }), 300);
  if (next === "spread") setTimeout(() => $("spreadOptions").querySelector(".spread-opt")?.focus({ preventScroll: true }), 500);
}

const openVeils = [];
let returnFocus = null;
function openVeil(id) {
  const v = $(id);
  if (!openVeils.includes(id)) { openVeils.push(id); if (openVeils.length === 1) returnFocus = document.activeElement; }
  v.hidden = false; v.offsetHeight; v.classList.add("in");
  v.scrollTop = 0;
  v.querySelector("[data-close]").focus({ preventScroll: true });
}
function closeVeil(id) {
  const v = $(id);
  const i = openVeils.indexOf(id);
  if (i < 0) return;
  openVeils.splice(i, 1);
  v.classList.remove("in");
  setTimeout(() => { if (!openVeils.includes(id)) v.hidden = true; }, 420);
  if (!openVeils.length && returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
}
document.querySelectorAll(".veil").forEach((v) => {
  v.querySelector("[data-close]").addEventListener("click", () => closeVeil(v.id));
  v.addEventListener("click", (e) => { if (e.target === v) closeVeil(v.id); });
});

// ---------- the reading state ----------
let current = null;   // { spreadKey, intention, date, draws: [{card, reversed, position, revealed}], saved }
let deck = [];
let fan = [];         // fan card elements, by deck index
let placedEls = [];   // card elements on the table, by position
let slots = [];       // { el, name }
let phase = "idle";   // shuffling | choosing | placing | turning | done
let busy = false;
let autoDraw = false; // "Draw now": the grove shuffles, chooses and turns the cards by itself

function prompt(html) {
  const p = $("prompt");
  p.style.opacity = 0;
  setTimeout(() => { p.innerHTML = html; p.style.opacity = 1; }, 220);
}
const working = (text) => `<span class="grove-progress" aria-hidden="true"></span>${text}`;
function words(n) { return ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] || n; }

function clearTable() {
  table.querySelectorAll(".tc, .slot, .slot-name").forEach((el) => el.remove());
  $("paths").innerHTML = "";
  fan = []; placedEls = []; slots = [];
  table.classList.remove("fan-out");
}

// ---------- geometry ----------
function geometry() {
  const W = table.clientWidth, H = table.clientHeight;
  const small = W < 760;
  const fw = Math.round(clamp(46, Math.min(W * 0.062, H * 0.13), 96));
  const fh = Math.round(fw * 1.62);
  return { W, H, small, fw, fh, pad: small ? 16 : clamp(24, W * 0.05, 80) };
}

function spreadArea(g, withFan) {
  const top = 10;
  const bottom = withFan ? g.H - g.fh - fanArc(g).drop - (g.small ? 22 : 40) : g.H - 6;
  return { x: g.pad, y: top, w: g.W - g.pad * 2, h: Math.max(80, bottom - top) };
}

function slotRects(area, lay, n, small) {
  const gapX = clamp(14, area.w * 0.045, 64), gapY = clamp(8, area.h * 0.025, 20);
  const fit = (L) => {
    const byH = ((area.h + gapY) * 2) / lay.rows - L - gapY;
    const byW = (area.w - (lay.cols - 1) * gapX) / lay.cols;
    return Math.min(byH / 1.62, byW, small ? 150 : 210);
  };
  let L = n <= 4 ? (small ? 34 : 40) : 0;
  let cw = fit(L);
  if (L && cw < 56) { L = 0; cw = fit(0); }
  cw = Math.floor(cw);
  const ch = Math.floor(cw * 1.62);
  const unit = (ch + L + gapY) / 2;
  const totalW = lay.cols * cw + (lay.cols - 1) * gapX, totalH = lay.rows * unit - gapY;
  const x0 = area.x + (area.w - totalW) / 2, y0 = area.y + (area.h - totalH) / 2;
  return { L, rects: lay.at.map(([c, r]) => ({ x: x0 + (c - 1) * (cw + gapX), y: y0 + (r - 1) * unit, w: cw, h: ch })) };
}

function place(el, r, rot = 0) {
  el.style.left = `${r.x}px`; el.style.top = `${r.y}px`; el.style.width = `${r.w}px`; el.style.height = `${r.h}px`;
  el.style.setProperty("--rot", `${rot}deg`);
}

function fanArc(g) {
  const hw = g.W * (g.small ? 0.46 : 0.42);
  const drop = clamp(22, g.H * 0.1, 90);
  const R = (hw * hw + drop * drop) / (2 * drop);
  return { R, a: Math.asin(Math.min(0.95, hw / R)), drop };
}
function fanRect(g, i, n) {
  const { R, a, drop } = fanArc(g);
  const t = n === 1 ? 0 : -a + (2 * a * i) / (n - 1);
  const cx = g.W / 2, cy = g.H - drop - g.fh / 2 - 2 + R;
  const x = cx + R * Math.sin(t), y = cy - R * Math.cos(t);
  return { r: { x: x - g.fw / 2, y: y - g.fh / 2, w: g.fw, h: g.fh }, rot: (t * 180) / Math.PI };
}

let lastLayout = null;
function layout(animate = true) {
  if (!current || scene !== "table") return;
  const g = geometry();
  const withFan = phase === "shuffling" || phase === "choosing" || phase === "placing";
  const lay = LAYOUTS[current.spreadKey];
  const { L, rects } = slotRects(spreadArea(g, withFan), lay, current.draws.length, g.small);
  table.classList.toggle("small-labels", !L);
  const all = [...table.querySelectorAll(".tc, .slot, .slot-name")];
  if (!animate) all.forEach((el) => el.classList.add("instant"));
  slots.forEach((s, i) => {
    place(s.el, rects[i]);
    s.name.style.left = `${rects[i].x + rects[i].w / 2}px`;
    s.name.style.top = `${rects[i].y + rects[i].h + 10}px`;
    s.name.style.maxWidth = `${rects[i].w + 24}px`;
  });
  placedEls.forEach((el, i) => el && place(el, rects[i]));
  if (phase === "choosing" || phase === "placing") fan.forEach((el, i) => { if (el && el.classList.contains("in-fan")) { const f = fanRect(g, i, fan.length); place(el, f.r, f.rot); } });
  lastLayout = rects;
  drawPaths(rects, lay, !animate);
  if (!animate) requestAnimationFrame(() => requestAnimationFrame(() => all.forEach((el) => el.classList.remove("instant"))));
}

function drawPaths(rects, lay, still) {
  const svg = $("paths");
  const c = (r) => [r.x + r.w / 2, r.y + r.h / 2];
  svg.innerHTML = lay.paths.map(([a, b], i) => {
    const [x1, y1] = c(rects[a]), [x2, y2] = c(rects[b]);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="${still ? "animation:none;stroke-dashoffset:0" : `animation-delay:${0.4 + i * 0.05}s`}"/>`;
  }).join("");
}

// ---------- III. shuffle, fan, choose ----------
async function startTable(spreadKey, auto = false) {
  autoDraw = auto;
  const spread = SPREADS[spreadKey];
  current = {
    spreadKey,
    intention: heldSilently() ? "" : $("intention").value.trim(),
    silent: heldSilently(),
    date: new Date().toISOString(),
    saved: false,
    draws: []
  };
  current.allowRev = $("reversals").checked;
  deck = shuffle(DECK);
  phase = "shuffling";
  clearTable();
  $("tableSpread").textContent = auto ? `${SPREAD_INFO[spreadKey].name} · chosen for your question` : SPREAD_INFO[spreadKey].name;
  $("prompt").innerHTML = "";
  showFoot("shuffle");
  await go("table");
  prompt(autoDraw ? working("Breathe in. The grove is shuffling…") : "Breathe in. The deck is shuffling…");

  // the empty places
  spread.positions.forEach((pos, i) => {
    const el = document.createElement("div");
    el.className = "slot";
    el.innerHTML = `<span class="slot-num">${ROMAN[i + 1]}</span>`;
    const name = document.createElement("div");
    name.className = "slot-name";
    name.textContent = shortPos(pos);
    table.append(el, name);
    slots.push({ el, name });
  });

  // the deck, stacked in the centre
  const g = geometry();
  const deckRect = { x: g.W / 2 - g.fw * 0.65, y: g.H * 0.48 - g.fh * 0.65, w: g.fw * 1.3, h: g.fh * 1.3 };
  const frag = document.createDocumentFragment();
  deck.forEach((card, i) => {
    const el = document.createElement("div");
    el.className = "tc in-fan instant";
    el.tabIndex = -1;
    el.innerHTML = `<div class="tc-inner"><div class="tc-face tc-back"><div class="back"></div></div><div class="tc-face tc-front"></div></div>`;
    place(el, { ...deckRect, x: deckRect.x - i * 0.12, y: deckRect.y - i * 0.12 }, (randInt(5) - 2) * 0.6);
    el.addEventListener("click", () => onCardClick(el));
    frag.appendChild(el);
    fan.push(el);
  });
  table.appendChild(frag);
  layout(false);
  slots.forEach((s) => { s.el.style.opacity = 0; s.name.style.opacity = 0; });
  await wait(60);
  fan.forEach((el) => el.classList.remove("instant"));

  // riffle a few times
  if (!reduceMotion) {
    const top = fan.slice(-14);
    for (let k = 0; k < 4; k++) {
      top.forEach((el, j) => {
        el.style.transitionDuration = "0.3s";
        const side = (j + k) % 2 ? 1 : -1;
        el.style.left = `${deckRect.x + side * g.fw * (0.55 + Math.random() * 0.2)}px`;
        el.style.setProperty("--rot", `${side * (4 + Math.random() * 4)}deg`);
      });
      await wait(320);
      top.forEach((el) => { el.style.left = `${deckRect.x}px`; el.style.setProperty("--rot", `${(Math.random() - 0.5) * 2}deg`); });
      await wait(300);
    }
    top.forEach((el) => (el.style.transitionDuration = ""));
  }

  // fan out
  phase = "choosing";
  fan.forEach((el, i) => { el.style.transitionDelay = `${reduceMotion ? 0 : i * 9}ms`; el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-label", "A face-down card"); });
  slots.forEach((s, i) => { s.el.style.transitionDelay = s.name.style.transitionDelay = `${0.5 + i * 0.06}s`; s.el.style.opacity = 1; s.name.style.opacity = 1; });
  layout(true);
  await wait(900 + fan.length * 9);
  fan.forEach((el) => (el.style.transitionDelay = ""));
  slots.forEach((s) => (s.el.style.transitionDelay = s.name.style.transitionDelay = ""));
  if (autoDraw) {
    showFoot("none");
    prompt(working("The grove is choosing your cards…"));
    autoChoose(true);
    return;
  }
  showFoot("choose");
  nextSlotHint();
}

function nextSlotHint() {
  const n = current.draws.length, total = SPREADS[current.spreadKey].positions.length;
  slots.forEach((s, i) => s.el.classList.toggle("next", i === n));
  if (n === 0) prompt(total === 1 ? "Let your hand find <b>one card</b>." : `Let your hand find <b>${words(total)} cards</b>.`);
  else { const w = String(words(total - n)); prompt(`<b>${w[0].toUpperCase() + w.slice(1)}</b> more ${total - n === 1 ? "card" : "cards"}.`); }
}

function pick(el) {
  if (phase !== "choosing") return;
  const idx = fan.indexOf(el);
  const i = current.draws.length;
  const positions = SPREADS[current.spreadKey].positions;
  const card = deck[idx];
  const reversed = current.allowRev && randInt(100) < 30;
  current.draws.push({ card, reversed, position: positions[i], revealed: false });
  el.classList.remove("in-fan");
  el.classList.add("placed");
  if (reversed) el.classList.add("reversed");
  el.querySelector(".tc-front").innerHTML = faceHTML(card, reversed);
  el.dataset.slot = i;
  el.setAttribute("aria-label", `Card ${i + 1}, ${positions[i]}. Turn it over.`);
  el.style.zIndex = 10 + i;
  placedEls[i] = el;
  place(el, lastLayout[i], 0);
  if (current.draws.length === positions.length) finishChoosing();
  else if (!autoDraw) nextSlotHint();
}

async function finishChoosing() {
  phase = "placing";
  slots.forEach((s) => s.el.classList.remove("next"));
  showFoot("none");
  await wait(900);
  table.classList.add("fan-out");
  fan.forEach((el) => {
    if (!el.classList.contains("in-fan")) return;
    el.style.transitionDelay = `${Math.random() * 160}ms`;
    el.style.top = `${parseFloat(el.style.top) + 260}px`;
    el.classList.add("gone");
  });
  await wait(700);
  fan.forEach((el) => el.classList.contains("in-fan") && el.remove());
  phase = "turning";
  layout(true);
  await wait(500);
  if (autoDraw) {
    autoDraw = false;
    prompt(working(current.draws.length === 1 ? "Turning your card…" : "Turning your cards…"));
    await wait(700);
    for (let i = 0; i < current.draws.length; i++) { flip(i); await wait(current.draws.length > 4 ? 160 : 320); }
    // Let the cards be seen for a breath, then open the whole reading (written for their question).
    await wait(1600);
    if (phase === "done" && current) showWhole();
    return;
  }
  prompt(current.draws.length === 1 ? "Touch the card to turn it over." : "Touch a card to turn it over.");
  showFoot("turn");
  placedEls[0]?.focus({ preventScroll: true });
}

async function autoChoose(fast = false) {
  if (phase !== "choosing" || busy) return;
  busy = true;
  while (phase === "choosing") {
    const left = fan.filter((el) => el.classList.contains("in-fan"));
    const el = left[randInt(left.length)];
    el.style.setProperty("--lift", "-30px");
    await wait(fast ? 200 : 260);
    el.style.removeProperty("--lift");
    pick(el);
    await wait(fast ? 260 : 380);
  }
  busy = false;
}

function onCardClick(el) {
  if (el.classList.contains("in-fan")) return pick(el);
  if (el.classList.contains("placed") && (phase === "turning" || phase === "done")) openCard(Number(el.dataset.slot));
}

// ---------- IV. turn and read ----------
function flip(i) {
  const d = current.draws[i];
  if (d.revealed) return false;
  d.revealed = true;
  const el = placedEls[i];
  el.classList.add("flipped");
  el.setAttribute("aria-label", `${d.position}: ${d.card.name}${d.reversed ? ", reversed" : ""}. Read this card.`);
  if (current.draws.every((x) => x.revealed)) allTurned();
  return true;
}

function allTurned() {
  phase = "done";
  showFoot("done");
  prompt("The cards have spoken. Touch any card to read it again.");
}

async function openCard(i) {
  if (flip(i)) await wait(820);
  showDetail(i);
}

let viewing = 0;
function showDetail(i) {
  viewing = i;
  const d = current.draws[i], n = current.draws.length;
  $("dCard").innerHTML = faceHTML(d.card, d.reversed);
  $("dPos").textContent = `${ROMAN[i + 1]} · ${d.position}`;
  $("dName").innerHTML = `${esc(d.card.name)}${d.reversed ? '<span class="d-rev">Reversed</span>' : ""}`;
  $("dKw").textContent = d.card.keywords;
  $("dMeaning").textContent = d.reversed ? d.card.reversed : d.card.upright;
  $("dCount").textContent = n > 1 ? `${i + 1} of ${n}` : "";
  $("dPrev").disabled = i === 0;
  $("dPrev").style.visibility = n > 1 ? "" : "hidden";
  $("dNext").textContent = i < n - 1 ? (current.draws[i + 1].revealed ? "Next card →" : "Turn the next →") : "The whole reading →";
  const t = document.querySelector(".detail-text");
  [t, $("dCard").firstElementChild].forEach((el) => { el.style.animation = "none"; el.offsetHeight; el.style.animation = ""; });
  if ($("detail").hidden) openVeil("detail");
}

async function detailNext() {
  const n = current.draws.length;
  if (viewing < n - 1) {
    const i = viewing + 1;
    if (flip(i)) { closeVeil("detail"); await wait(900); showDetail(i); openVeil("detail"); }
    else showDetail(i);
  } else {
    closeVeil("detail");
    current.draws.forEach((_, k) => flip(k));
    await wait(300);
    showWhole();
  }
}

async function turnAll() {
  if (busy) return;
  busy = true;
  showFoot("none");
  let any = false;
  for (let i = 0; i < current.draws.length; i++) { if (flip(i)) { any = true; await wait(240); } }
  busy = false;
  if (any) await wait(800);
  showDetail(0);
}

// ---------- V. the whole reading ----------
function showWhole() {
  const e = current;
  $("wQuestion").textContent = e.intention ? `“${e.intention}”` : e.silent ? "A question held in your heart." : "An open reading, no question spoken.";
  $("wCards").innerHTML = e.draws.map((d, i) => `
    <li><button type="button" data-i="${i}" aria-label="Read ${esc(d.card.name)}">
      <div class="w-card">${faceHTML(d.card, d.reversed)}</div>
      <span class="w-pos">${esc(shortPos(d.position))}</span>
      <span class="w-name">${esc(d.card.name)}${d.reversed ? " <i>(reversed)</i>" : ""}</span>
    </button></li>`).join("");
  $("wCards").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => showDetail(Number(b.dataset.i))));
  const wh = document.querySelector(".whole");
  wh.classList.toggle("few", e.draws.length <= 4);
  wh.style.setProperty("--n", e.draws.length);
  $("saveBtn").disabled = !!e.saved;
  $("saveBtn").textContent = e.saved ? "Kept in your journal" : "Keep in journal";
  if (!e.ai) requestReading(e);
  else renderReading();
  openVeil("whole");
}

// ---------- one reading a day: who is this browser? ----------
// A random ID kept in this browser, and a one-way summary of the browser's traits, so the
// server can tell a returning visitor even in a private window. Neither says who you are.
function deviceId() {
  try {
    let id = localStorage.getItem("tarot-device");
    if (!id || id.length < 16) {
      id = (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""));
      localStorage.setItem("tarot-device", id);
    }
    return id;
  } catch { return "no-storage-" + Math.random().toString(36).slice(2) + Date.now().toString(36); }
}

let printPromise = null;
function browserPrint() {
  if (printPromise) return printPromise;
  printPromise = (async () => {
    const n = navigator, s = screen;
    const parts = [
      n.userAgent, n.language, (n.languages || []).join(","), n.platform, n.hardwareConcurrency, n.deviceMemory, n.maxTouchPoints,
      Intl.DateTimeFormat().resolvedOptions().timeZone, new Date().getTimezoneOffset(),
      `${s.width}x${s.height}x${s.colorDepth}`, window.devicePixelRatio,
    ];
    try { // how this browser draws a little text
      const c = document.createElement("canvas"); c.width = 240; c.height = 40;
      const g = c.getContext("2d");
      g.textBaseline = "top"; g.font = "16px 'Times New Roman', serif"; g.fillStyle = "#7a4"; g.fillRect(4, 4, 90, 20);
      g.fillStyle = "#123"; g.fillText("Tarot of the Grove \u263D\u25CB\u263E", 6, 8);
      parts.push(c.toDataURL());
    } catch { parts.push("no-canvas"); }
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      const info = gl && gl.getExtension("WEBGL_debug_renderer_info");
      parts.push(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "no-webgl");
    } catch { parts.push("no-webgl"); }
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("|")));
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
  })().catch(() => "unavailable-" + deviceId().replace(/-/g, ""));
  return printPromise;
}

// ---------- the reading, written for this person by Claude (api/reading.js) ----------
// If the AI isn't available, the page quietly shows the patterns in the cards instead.
const paras = (text) => text.trim().split(/\n\s*\n/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");

function renderReading() {
  const e = current;
  if (!e) return;
  const ai = e.ai || { state: "off" };
  const box = $("wSummary"), note = $("wNote");
  const live = ai.state === "loading" || ai.state === "streaming" || ai.state === "done";
  document.querySelector(".whole").classList.toggle("ai", live);
  box.classList.toggle("ai-text", live);
  box.setAttribute("aria-busy", String(ai.state === "loading" || ai.state === "streaming"));
  if (ai.state === "loading") {
    box.innerHTML = '<p class="w-listening">The trees are listening<span class="dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></p>';
    note.textContent = "";
  } else if (ai.state === "streaming") {
    box.innerHTML = paras(ai.text).replace(/<\/p>$/, '<span class="quill" aria-hidden="true"></span></p>');
    note.textContent = "The trees are speaking…";
  } else if (ai.state === "done") {
    box.innerHTML = paras(ai.text);
    note.textContent = "Written for you by Claude, an AI, from the cards you drew.";
  } else {
    box.innerHTML = summarize(e.draws);
    note.innerHTML = !ai.message ? "" : ai.final
      ? `${esc(ai.message)} Here is what your cards show together.`
      : `${esc(ai.message)} <button class="quiet-btn" type="button" id="retryBtn">Ask again</button>`;
    const retry = $("retryBtn");
    if (retry) retry.addEventListener("click", () => requestReading(e));
  }
}

let renderQueued = false;
function queueRender(e) {
  if (renderQueued || current !== e) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; if (current === e) renderReading(); });
}

async function requestReading(e) {
  const ctrl = new AbortController();
  e.ai = { state: "loading", text: "", ctrl };
  if (current === e) renderReading();
  let timer = setTimeout(() => ctrl.abort(), 45000); // the first words should come well before this
  try {
    const r = await fetch("/api/reading", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...ownerHeaders() },
      body: JSON.stringify({
        spread: e.spreadKey, question: e.intention || "", silent: !!e.silent,
        draws: e.draws.map((d) => ({ id: d.card.id, reversed: !!d.reversed })),
        device: deviceId(), print: await browserPrint(),
      }),
      signal: ctrl.signal,
    });
    if (!r.ok || !(r.headers.get("content-type") || "").startsWith("text/plain") || !r.body) {
      let said = "", reason = "";
      try { const j = await r.json(); said = j.message || ""; reason = j.reason || ""; } catch {}
      throw Object.assign(new Error("unavailable"), { status: r.status, said, reason });
    }
    e.ai.state = "streaming";
    const reader = r.body.getReader(), dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      clearTimeout(timer);
      timer = setTimeout(() => ctrl.abort(), 30000); // a stalled stream gives up after a while
      e.ai.text += dec.decode(value, { stream: true });
      queueRender(e);
    }
    e.ai.text += dec.decode();
    if (!e.ai.text.trim()) throw new Error("empty");
    e.ai.state = "done";
    if (e.saved) keepReadingText(e);
  } catch (err) {
    if (e.ai.cancelled) return;
    if (e.ai.text.trim().length > 400) { // most of it arrived; keep what came
      e.ai.text = e.ai.text.trim() + "…";
      e.ai.state = "done";
    } else {
      const quiet = err.status === 503 || err.status === 404 || err.status === 405; // not switched on yet: no note
      const told = (err.status === 429 || err.status === 400) && err.said;
      const message = quiet ? "" : told ? err.said : "The trees were quiet just now, so here is what the cards show together.";
      e.ai = { state: "off", message, final: err.reason === "once" || err.reason === "busy" };
    }
  } finally {
    clearTimeout(timer);
  }
  if (current === e) renderReading();
}

function cancelReading(e) {
  if (e && e.ai && e.ai.ctrl && (e.ai.state === "loading" || e.ai.state === "streaming")) {
    e.ai.cancelled = true;
    e.ai.ctrl.abort();
  }
}

function summarize(draws) {
  const majors = draws.filter((d) => d.card.arcana === "Major").length;
  const revs = draws.filter((d) => d.reversed).length;
  const suitCount = {};
  draws.forEach((d) => { if (d.card.suit) suitCount[d.card.suit] = (suitCount[d.card.suit] || 0) + 1; });
  const lines = [];

  if (majors / draws.length >= 0.5) lines.push("<b>Many Major Arcana.</b> A soul-level moment; larger forces are moving through your question.");
  else if (majors === 0 && draws.length > 1) lines.push("<b>No Major Arcana.</b> This rests in your hands; everyday choices shape what comes.");

  const top = Object.entries(suitCount).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 2) {
    const s = SUITS[top[0]];
    lines.push(`<b>${top[0]} lead the reading.</b> ${s.element}: the energy centers on ${s.domain}.`);
  }

  if (revs === 0) lines.push("<b>All upright.</b> The energy flows freely; the path is open.");
  else if (revs / draws.length > 0.5) lines.push("<b>Mostly reversed.</b> Look inward; something is blocked, delayed, or asking for healing first.");
  else lines.push(`<b>${revs} reversed.</b> Notice where energy is held back; that is your work.`);

  const last = draws[draws.length - 1];
  lines.push(`<b>The final card, ${esc(last.card.name)}${last.reversed ? " reversed" : ""}.</b> ${esc(last.reversed ? last.card.reversed : last.card.upright)}`);
  return lines.map((l) => `<p>${l}</p>`).join("");
}

function readingText(entry) {
  const head = `${SPREADS[entry.spreadKey].name}\n${entry.intention ? `Question: ${entry.intention}\n` : ""}`;
  const words = entry.ai && entry.ai.state === "done" ? `\n\n${entry.ai.text.trim()}` : "";
  return head + "\n" + entry.draws.map((d) =>
    `${d.position}: ${d.card.name}${d.reversed ? " (reversed)" : ""}\n  ${d.reversed ? d.card.reversed : d.card.upright}`
  ).join("\n\n") + words + "\n\nTarot of the Grove · treemedium.vercel.app/tarot";
}

// ---------- journal ----------
function loadJournal() { try { return JSON.parse(localStorage.getItem(JOURNAL_KEY)) || []; } catch { return []; } }
function saveJournal(list) { localStorage.setItem(JOURNAL_KEY, JSON.stringify(list)); updateCount(); }
function updateCount() { const n = loadJournal().length; $("journalCount").textContent = n ? ` · ${n}` : ""; }

function saveCurrent() {
  if (!current || current.saved) return;
  const list = loadJournal();
  list.unshift({
    spreadKey: current.spreadKey, intention: current.intention, silent: !!current.silent, date: current.date,
    draws: current.draws.map((d) => ({ id: d.card.id, reversed: d.reversed, position: d.position })),
    ...(current.ai && current.ai.state === "done" ? { ai: current.ai.text } : {})
  });
  saveJournal(list);
  current.saved = true;
  $("saveBtn").disabled = true;
  $("saveBtn").textContent = "Kept in your journal";
}

function hydrate(entry) {
  const byId = Object.fromEntries(DECK.map((c) => [c.id, c]));
  return {
    ...entry, saved: true, ai: entry.ai ? { state: "done", text: entry.ai } : undefined,
    draws: entry.draws.map((d) => ({ ...d, card: byId[d.id], revealed: true }))
  };
}

// A reading kept before its words finished arriving gets them once they do.
function keepReadingText(e) {
  const list = loadJournal();
  const entry = list.find((x) => x.date === e.date);
  if (entry && !entry.ai) { entry.ai = e.ai.text; saveJournal(list); }
}

function renderJournal() {
  const list = loadJournal();
  const el = $("journalList");
  if (!list.length) { el.innerHTML = '<p class="muted">Nothing kept yet. When a reading speaks to you, choose “Keep in journal” and it will wait for you here.</p>'; return; }
  el.innerHTML = list.map((raw, i) => {
    const e = hydrate(raw);
    const when = new Date(e.date).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
    return `<div class="journal-entry">
      <button class="journal-open" type="button" data-i="${i}">
        <span class="date">${esc(when)} · ${esc(SPREAD_INFO[e.spreadKey]?.name || "")}</span>
        <i>${e.intention ? `“${esc(e.intention)}”` : "An open reading"}</i>
        <small>${e.draws.map((d) => esc(d.card.name)).join(" · ")}</small>
      </button>
      <button class="quiet-btn del" type="button" data-i="${i}" aria-label="Delete this reading">Delete</button>
    </div>`;
  }).join("");
  el.querySelectorAll(".journal-open").forEach((b) => b.addEventListener("click", () => reopen(loadJournal()[Number(b.dataset.i)])));
  el.querySelectorAll(".del").forEach((b) => b.addEventListener("click", () => {
    const l = loadJournal(); l.splice(Number(b.dataset.i), 1); saveJournal(l); renderJournal();
  }));
}

async function reopen(raw) {
  cancelReading(current);
  closeVeil("journal");
  closeVeil("whole");
  current = hydrate(raw);
  phase = "done";
  clearTable();
  $("tableSpread").textContent = SPREAD_INFO[current.spreadKey].name;
  $("prompt").innerHTML = "";
  await go("table");
  current.draws.forEach((d, i) => {
    const s = document.createElement("div"); s.className = "slot";
    const name = document.createElement("div"); name.className = "slot-name"; name.textContent = shortPos(d.position);
    const el = document.createElement("div");
    el.className = "tc placed flipped" + (d.reversed ? " reversed" : "");
    el.dataset.slot = i; el.tabIndex = 0; el.setAttribute("role", "button");
    el.setAttribute("aria-label", `${d.position}: ${d.card.name}. Read this card.`);
    el.innerHTML = `<div class="tc-inner"><div class="tc-face tc-back"><div class="back"></div></div><div class="tc-face tc-front">${faceHTML(d.card, d.reversed)}</div></div>`;
    el.addEventListener("click", () => onCardClick(el));
    table.append(s, name, el);
    slots.push({ el: s, name }); placedEls.push(el);
  });
  layout(false);
  showFoot("done");
  prompt("A reading you kept. Touch any card to read it again.");
  await wait(500);
  showWhole();
}

// ---------- footer buttons on the table ----------
function showFoot(mode) {
  $("autoBtn").hidden = mode !== "choose";
  $("turnAllBtn").hidden = mode !== "turn" || current.draws.length < 2;
  $("wholeBtn").hidden = mode !== "done";
  $("restartBtn").hidden = mode === "shuffle";
}

function restart() {
  cancelReading(current);
  for (const id of [...openVeils]) closeVeil(id);
  phase = "idle";
  current = null;
  $("intention").value = "";
  go("ask").then(clearTable);
}

// ---------- ambient: drifting gold motes ----------
function motes() {
  const cv = $("motes"), ctx = cv.getContext("2d");
  let W, H, dpr, pts = [];
  const resize = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(clamp(24, (W * H) / 26000, 70));
    pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.5 + Math.random() * 1.5, s: 0.08 + Math.random() * 0.28, p: Math.random() * Math.PI * 2, w: 0.4 + Math.random() * 0.9 }));
  };
  const frame = (t) => {
    ctx.clearRect(0, 0, W, H);
    for (const m of pts) {
      if (!reduceMotion) { m.y -= m.s; m.x += Math.sin(t / 2400 + m.p) * 0.15; if (m.y < -6) { m.y = H + 6; m.x = Math.random() * W; } }
      const a = 0.18 + 0.5 * (0.5 + 0.5 * Math.sin(t / (900 / m.w) + m.p));
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 3, 0, Math.PI * 2); ctx.fillStyle = `rgba(201,164,95,${a * 0.12})`; ctx.fill();
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fillStyle = `rgba(232,205,150,${a})`; ctx.fill();
    }
    if (!reduceMotion && !document.hidden) requestAnimationFrame(frame);
  };
  resize();
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !reduceMotion) requestAnimationFrame(frame); });
  requestAnimationFrame(frame);
}

// ---------- wire up ----------
renderSpreadOptions();
updateCount();
motes();
document.querySelector('[data-panel="ask"]').classList.add("in");

// Type the question, or keep it in the heart (nothing typed; the reading speaks to what they hold).
const heldSilently = () => document.querySelector('input[name="askmode"]:checked')?.value === "hold";
document.querySelectorAll('input[name="askmode"]').forEach((r) => r.addEventListener("change", () => {
  const hold = heldSilently();
  $("intention").hidden = hold;
  $("askHeld").hidden = !hold;
  if (!hold) $("intention").focus({ preventScroll: true });
}));

// How many cards: a row of choices on the first screen (three cards unless they pick another).
// Owner pass (Patti and Korey): unlock once at /tarot#owner with the /names password; this browser
// then skips the daily limits. The password stays in this browser only.
const OWNER_KEY = "grove-owner";
const ownerHeaders = () => { const p = localStorage.getItem(OWNER_KEY); return p ? { "x-owner-pass": p } : {}; };
function showOwner() {
  const on = !!localStorage.getItem(OWNER_KEY);
  $("ownerBadge").hidden = !on;
}
// An on-page password field (browsers can silently block pop-up prompts).
function openOwnerForm() {
  $("ownerForm").hidden = false;
  $("ownerMsg").textContent = "";
  setTimeout(() => $("ownerPw").focus(), 50);
}
function closeOwnerForm() {
  $("ownerForm").hidden = true;
  $("ownerPw").value = "";
  if (location.hash === "#owner") history.replaceState(null, "", location.pathname);
}
$("ownerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $("ownerPw").value;
  if (!pw) return;
  $("ownerMsg").textContent = "Checking…";
  try {
    const r = await fetch("/api/names", { headers: { "x-names-password": pw }, cache: "no-store" });
    if (!r.ok) { const j = await r.json().catch(() => ({})); $("ownerMsg").textContent = j.message || "That password isn’t right."; return; }
    localStorage.setItem(OWNER_KEY, pw);
    closeOwnerForm();
    showOwner();
  } catch { $("ownerMsg").textContent = "Couldn’t reach the site. Please try again."; }
});
$("ownerCancel").addEventListener("click", closeOwnerForm);
$("ownerOff").addEventListener("click", () => { localStorage.removeItem(OWNER_KEY); showOwner(); });
showOwner();
if (location.hash === "#owner") openOwnerForm();
addEventListener("hashchange", () => { if (location.hash === "#owner") openOwnerForm(); });

// Draw now: Claude chooses the spread (3, 4 or 5 cards) for their question, then the grove draws.
const AUTO_SPREADS = ["three", "triple", "crossroads", "grove"];
async function chooseSpread(question, silent) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 16000);
  try {
    const r = await fetch("/api/spread", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...ownerHeaders() },
      body: JSON.stringify({ question, silent }),
      signal: ctrl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok && AUTO_SPREADS.includes(j.spread)) return j.spread;
  } catch { /* fall through */ }
  finally { clearTimeout(timer); }
  return AUTO_SPREADS[randInt(AUTO_SPREADS.length)]; // the grove picks if Claude can't
}
$("askForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (phase !== "idle" || busy) return;
  busy = true;
  const silent = heldSilently();
  const q = silent ? "" : $("intention").value.trim();
  $("spreadQuestion").textContent = q ? `“${q}”` : silent ? "A question held in the heart" : "An open reading";
  const btn = $("drawBtn"), label = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = working("The grove is listening…");
  const key = await chooseSpread(q, silent);
  btn.disabled = false;
  btn.textContent = label;
  busy = false;
  startTable(key, true);
});
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
$("autoBtn").addEventListener("click", autoChoose);
$("turnAllBtn").addEventListener("click", turnAll);
$("wholeBtn").addEventListener("click", showWhole);
$("restartBtn").addEventListener("click", restart);
$("againBtn").addEventListener("click", restart);
$("dPrev").addEventListener("click", () => viewing > 0 && showDetail(viewing - 1));
$("dNext").addEventListener("click", detailNext);
$("saveBtn").addEventListener("click", saveCurrent);
$("journalBtn").addEventListener("click", () => { renderJournal(); openVeil("journal"); });
$("copyBtn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(readingText(current)); $("copyBtn").textContent = "Copied"; setTimeout(() => ($("copyBtn").textContent = "Copy reading"), 1600); }
  catch { alert(readingText(current)); }
});
table.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("tc")) { e.preventDefault(); onCardClick(e.target); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && openVeils.length) { closeVeil(openVeils[openVeils.length - 1]); return; }
  if (openVeils[openVeils.length - 1] === "detail") {
    if (e.key === "ArrowRight") detailNext();
    if (e.key === "ArrowLeft" && viewing > 0) showDetail(viewing - 1);
  }
});
let rz;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => layout(false), 80); });
