const $ = (id) => document.getElementById(id);
const JOURNAL_KEY = "hecate-grove-journal";

let current = null; // { spreadKey, intention, draws: [{card, reversed, position}], date }

// ---------- helpers ----------
function randInt(max) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const ROMAN = ["0","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX","XX","XXI"];

function cardLabelNum(card) {
  if (card.arcana === "Major") return ROMAN[card.number];
  if (card.number === 1) return "A";
  if (card.number <= 10) return String(card.number);
  return card.rank[0];
}

function cardFaceHTML(card) {
  const suitClass = card.arcana === "Major" ? "Major" : card.suit;
  return `
    <div class="card face-card suit-${suitClass}">
      <div class="card-body">
        <div class="card-num">${cardLabelNum(card)}</div>
        <div class="card-glyph">${card.glyph}&#xFE0E;</div>
        <svg class="card-branches" viewBox="0 0 100 14" aria-hidden="true">
          <path d="M50 14 V2 M50 8 Q35 2 20 4 M50 8 Q65 2 80 4 M50 11 Q30 10 10 12 M50 11 Q70 10 90 12"
                stroke-width="1" fill="none"/>
        </svg>
        <div class="card-name">${esc(card.name)}</div>
      </div>
    </div>`;
}

// ---------- layouts: [column, first half-row] for each card; each card spans two half-rows ----------
const LAYOUTS = {
  single:     { cols: 1, rows: 2,  at: [[1, 1]] },
  three:      { cols: 3, rows: 2,  at: [[1, 1], [2, 1], [3, 1]] },
  triple:     { cols: 3, rows: 2,  at: [[1, 1], [2, 1], [3, 1]] },
  crossroads: { cols: 3, rows: 5,  at: [[2, 4], [1, 2], [3, 2], [2, 1]] },
  tree:       { cols: 3, rows: 11, at: [[2, 1], [3, 2], [1, 2], [3, 4], [1, 4], [2, 5], [3, 7], [1, 7], [2, 8], [2, 10]] }
};
const shortPos = (p) => p.split(/ — |: /)[0];

const stage = document.querySelector(".tarot-stage");
let step = "ask";
let lastStep = "ask";
let viewing = 0;

function go(next) {
  if (next === "journal") { lastStep = step === "journal" ? lastStep : step; renderJournal(); }
  step = next;
  document.querySelectorAll(".panel-step").forEach((el) => { el.hidden = el.dataset.step !== next; });
  stage.dataset.stage = next;
  stage.classList.toggle("in-journal", next === "journal");
  if (next === "ask") {
    stage.classList.remove("dealt");
    current = null;
    $("drawBtn").disabled = false;
  }
  if (next !== "journal") requestAnimationFrame(fitSpread);
}

// ---------- setup ----------
function initSpreads() {
  const sel = $("spread");
  Object.entries(SPREADS).forEach(([key, s]) => {
    const o = document.createElement("option");
    o.value = key;
    o.textContent = `${s.name} · ${s.positions.length} ${s.positions.length === 1 ? "card" : "cards"}`;
    sel.appendChild(o);
  });
  sel.value = "triple";
}

// ---------- draw ----------
function draw() {
  const spreadKey = $("spread").value;
  const spread = SPREADS[spreadKey];
  const allowRev = $("reversals").checked;
  const deck = shuffle(DECK);
  current = {
    spreadKey,
    intention: $("intention").value.trim(),
    date: new Date().toISOString(),
    saved: false,
    draws: spread.positions.map((position, i) => ({ card: deck[i], reversed: allowRev && randInt(100) < 30, position, revealed: false }))
  };
  const stack = $("deckStack");
  $("drawBtn").disabled = true;
  const deal = () => { stack.classList.remove("shuffling"); showTable(); };
  if (getComputedStyle(stack).display === "none" || matchMedia("(prefers-reduced-motion: reduce)").matches) return deal();
  stack.classList.add("shuffling");
  setTimeout(deal, 1500);
}

function showTable() {
  $("turnSpread").textContent = SPREADS[current.spreadKey].name;
  $("turnQuestion").textContent = current.intention ? `“${current.intention}”` : "No question spoken. An open reading.";
  $("revealBtn").disabled = false;
  renderSpread();
  stage.classList.add("dealt");
  go(current.draws.every((d) => d.revealed) ? "card" : "turn");
  if (step === "card") showCard(0);
}

function renderSpread() {
  const area = $("spreadArea");
  const lay = LAYOUTS[current.spreadKey];
  area.className = `spread ${current.spreadKey}`;
  area.innerHTML = "";
  current.draws.forEach((d, i) => {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.style.gridColumn = lay.at[i][0];
    slot.style.gridRow = `${lay.at[i][1]} / span 2`;
    slot.innerHTML = `
      <div class="flip ${d.revealed ? "" : "dealt"} ${d.revealed ? "revealed" : ""} ${d.reversed ? "reversed" : ""}" style="animation-delay:${i * 0.1}s"
           role="button" tabindex="0" aria-label="${d.revealed ? esc(`${d.position}: ${d.card.name}`) : `Turn card ${i + 1}: ${esc(d.position)}`}">
        <div class="flip-inner">
          <div class="face"><div class="card back"></div></div>
          <div class="face front">${cardFaceHTML(d.card)}</div>
        </div>
      </div>
      <div class="slot-label">${esc(shortPos(d.position))}</div>`;
    const flip = slot.querySelector(".flip");
    const act = () => (current.draws[i].revealed ? showCard(i) : revealCard(i, true));
    flip.addEventListener("click", act);
    flip.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
    area.appendChild(slot);
  });
  fitSpread();
}

// Size the cards so the whole spread fits the table, whatever the screen.
function fitSpread() {
  const area = $("spreadArea");
  if (!current || !stage.classList.contains("dealt")) return;
  const lay = LAYOUTS[current.spreadKey];
  const W = area.clientWidth, H = area.clientHeight;
  if (!W || !H) return;
  const gapX = Math.max(12, Math.min(48, W * 0.05));
  const gapY = Math.max(8, Math.min(18, H * 0.02));
  const halves = lay.rows / 2;
  const tryFit = (labelH) => {
    const byH = (H - (lay.rows - 1) * gapY) / lay.rows * 2 + gapY - labelH;
    const byW = (W - (lay.cols - 1) * gapX) / lay.cols;
    return Math.min(byH / 1.62, byW, 168);
  };
  let label = current.draws.length <= 4 ? 34 : 0;
  let w = tryFit(label);
  if (label && w < 80) { label = 0; w = tryFit(0); }
  w = Math.floor(w);
  const h = Math.floor(w * 1.62);
  const unit = (h + label - gapY) / 2;
  area.style.setProperty("--card-w", `${w}px`);
  area.style.setProperty("--card-h", `${h}px`);
  area.style.gridTemplateColumns = `repeat(${lay.cols}, ${w}px)`;
  area.style.gridTemplateRows = `repeat(${lay.rows}, ${Math.max(0, unit)}px)`;
  area.style.gap = `${gapY}px ${gapX}px`;
  area.classList.toggle("no-labels", !label);
  area.classList.toggle("mini", w < 74);
}

function revealCard(i, select) {
  const d = current.draws[i];
  if (d.revealed) return;
  d.revealed = true;
  const el = $("spreadArea").querySelectorAll(".flip")[i];
  el.classList.add("revealed");
  el.setAttribute("aria-label", `${d.position}: ${d.card.name}${d.reversed ? " reversed" : ""}`);
  if (current.draws.every((x) => x.revealed)) $("revealBtn").disabled = true;
  if (select) showCard(i);
}

function revealAll() {
  $("revealBtn").disabled = true;
  const hidden = current.draws.map((d, i) => (d.revealed ? -1 : i)).filter((i) => i >= 0);
  hidden.forEach((i, n) => setTimeout(() => revealCard(i, false), n * 160));
  setTimeout(() => showCard(0), hidden.length * 160 + 500);
}

// ---------- the panel: one card at a time, then the whole ----------
function showCard(i) {
  viewing = i;
  const d = current.draws[i];
  if (step !== "card") go("card");
  $("cardPos").textContent = d.position;
  $("cardName").innerHTML = `${esc(d.card.name)}${d.reversed ? '<span class="rev-tag">Reversed</span>' : ""}`;
  $("cardKw").textContent = d.card.keywords;
  $("cardMeaning").textContent = d.reversed ? d.card.reversed : d.card.upright;
  $("cardCount").textContent = `${i + 1} of ${current.draws.length}`;
  $("prevBtn").disabled = i === 0;
  const nextHidden = current.draws.findIndex((x, n) => n > i && !x.revealed);
  $("nextBtn").textContent = i < current.draws.length - 1 ? (nextHidden === i + 1 ? "Turn next →" : "Next →") : "The whole →";
  $("spreadArea").querySelectorAll(".flip").forEach((el, n) => el.classList.toggle("current", n === i));
  const box = document.querySelector('[data-step="card"]');
  box.style.animation = "none"; box.offsetHeight; box.style.animation = "";
}

function nextCard() {
  const n = viewing + 1;
  if (n >= current.draws.length) return showWhole();
  if (!current.draws[n].revealed) revealCard(n, false);
  showCard(n);
}

function showWhole() {
  current.draws.forEach((d, i) => d.revealed || revealCard(i, false));
  $("spreadArea").querySelectorAll(".flip").forEach((el) => el.classList.remove("current"));
  $("wholeQuestion").textContent = current.intention ? `“${current.intention}”` : "";
  $("wholeQuestion").hidden = !current.intention;
  $("readingSummary").innerHTML = summarize(current.draws);
  $("saveBtn").disabled = !!current.saved;
  $("saveBtn").textContent = current.saved ? "Kept in your journal" : "Keep in journal";
  go("whole");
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
  return head + "\n" + entry.draws.map((d) =>
    `${d.position}: ${d.card.name}${d.reversed ? " (reversed)" : ""}\n  ${d.reversed ? d.card.reversed : d.card.upright}`
  ).join("\n\n");
}

// ---------- journal ----------
function loadJournal() {
  try { return JSON.parse(localStorage.getItem(JOURNAL_KEY)) || []; } catch { return []; }
}
function saveJournal(list) { localStorage.setItem(JOURNAL_KEY, JSON.stringify(list)); updateCount(); }
function updateCount() { const n = loadJournal().length; $("journalCount").textContent = n ? ` (${n})` : ""; }

function saveCurrent() {
  if (!current || current.saved) return;
  const list = loadJournal();
  list.unshift({
    spreadKey: current.spreadKey,
    intention: current.intention,
    date: current.date,
    draws: current.draws.map((d) => ({ id: d.card.id, reversed: d.reversed, position: d.position }))
  });
  saveJournal(list);
  current.saved = true;
  $("saveBtn").disabled = true;
  $("saveBtn").textContent = "Kept in your journal";
}

function hydrate(entry) {
  const byId = Object.fromEntries(DECK.map((c) => [c.id, c]));
  return { ...entry, saved: true, draws: entry.draws.map((d) => ({ ...d, card: byId[d.id], revealed: true })) };
}

function renderJournal() {
  const list = loadJournal();
  const el = $("journalList");
  if (!list.length) { el.innerHTML = '<p class="muted">No readings kept yet. After a reading, choose Keep in journal.</p>'; return; }
  el.innerHTML = list.map((raw, i) => {
    const e = hydrate(raw);
    const when = new Date(e.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    const cards = e.draws.map((d) => esc(d.card.name)).join(" · ");
    return `
      <div class="journal-entry">
        <button class="journal-open" type="button" data-i="${i}">
          <span class="date">${esc(when)} · ${esc(SPREADS[e.spreadKey]?.name || "")}</span>
          ${e.intention ? `<i>“${esc(e.intention)}”</i>` : "<i>An open reading</i>"}
          <small>${cards}</small>
        </button>
        <button class="link-btn del" type="button" data-i="${i}" aria-label="Delete this reading">Delete</button>
      </div>`;
  }).join("");
  el.querySelectorAll(".journal-open").forEach((b) => b.addEventListener("click", () => {
    current = hydrate(loadJournal()[Number(b.dataset.i)]);
    showTable();
  }));
  el.querySelectorAll(".del").forEach((b) => b.addEventListener("click", () => {
    const l = loadJournal();
    l.splice(Number(b.dataset.i), 1);
    saveJournal(l);
    renderJournal();
  }));
}

// ---------- wire up ----------
initSpreads();
updateCount();
$("drawBtn").addEventListener("click", draw);
$("revealBtn").addEventListener("click", revealAll);
$("prevBtn").addEventListener("click", () => viewing > 0 && showCard(viewing - 1));
$("nextBtn").addEventListener("click", nextCard);
$("saveBtn").addEventListener("click", saveCurrent);
$("journalBack").addEventListener("click", () => go(lastStep === "journal" ? "ask" : lastStep));
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
$("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(readingText(current));
    $("copyBtn").textContent = "Copied";
    setTimeout(() => ($("copyBtn").textContent = "Copy reading"), 1500);
  } catch {
    alert(readingText(current));
  }
});
document.addEventListener("keydown", (e) => {
  if (step !== "card" || e.target.closest("textarea, select, input")) return;
  if (e.key === "ArrowRight") nextCard();
  if (e.key === "ArrowLeft" && viewing > 0) showCard(viewing - 1);
});
new ResizeObserver(fitSpread).observe($("spreadArea"));
