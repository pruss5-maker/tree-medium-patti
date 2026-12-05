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
                stroke="#6fa36b" stroke-width="1.2" fill="none"/>
        </svg>
        <div class="card-name">${esc(card.name)}</div>
      </div>
    </div>`;
}

// ---------- setup ----------
function initSpreads() {
  const sel = $("spread");
  Object.entries(SPREADS).forEach(([key, s]) => {
    const o = document.createElement("option");
    o.value = key;
    o.textContent = `${s.name} (${s.positions.length})`;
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
    draws: spread.positions.map((position, i) => ({
      card: deck[i],
      reversed: allowRev && randInt(100) < 30,
      position,
      revealed: false
    }))
  };

  const stack = $("deckStack");
  stack.classList.add("shuffling");
  $("drawBtn").disabled = true;
  $("reading").classList.add("hidden");

  setTimeout(() => {
    stack.classList.remove("shuffling");
    $("drawBtn").disabled = false;
    $("drawBtn").textContent = "Draw again";
    $("deckArea").classList.add("dealt-out");
    renderSpread();
  }, 1500);
}

function renderSpread() {
  const area = $("spreadArea");
  area.className = `spread ${current.spreadKey}`;
  area.innerHTML = "";

  current.draws.forEach((d, i) => {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.innerHTML = `
      <div class="flip dealt ${d.reversed ? "reversed" : ""}" style="animation-delay:${i * 0.12}s"
           role="button" tabindex="0" aria-label="Reveal card ${i + 1}: ${esc(d.position)}">
        <div class="flip-inner">
          <div class="face"><div class="card back"></div></div>
          <div class="face front">${cardFaceHTML(d.card)}</div>
        </div>
      </div>
      <div class="slot-label">${esc(d.position)}</div>`;
    const flip = slot.querySelector(".flip");
    const reveal = () => revealCard(i, flip);
    flip.addEventListener("click", reveal);
    flip.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); reveal(); } });
    area.appendChild(slot);
  });

  $("revealBtn").disabled = false;
  area.scrollIntoView({ behavior: "smooth", block: "start" });
}

function revealCard(i, el) {
  const d = current.draws[i];
  if (d.revealed) return;
  d.revealed = true;
  el.classList.add("revealed");
  el.setAttribute("aria-label", `${d.position}: ${d.card.name}${d.reversed ? " reversed" : ""}`);
  if (current.draws.every((x) => x.revealed)) {
    $("revealBtn").disabled = true;
    setTimeout(renderReading, 700);
  }
}

function revealAll() {
  document.querySelectorAll("#spreadArea .flip").forEach((el, i) => {
    setTimeout(() => revealCard(i, el), i * 180);
  });
}

// ---------- reading ----------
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

function readingHTML(entry) {
  return entry.draws.map((d) => `
    <div class="reading-item">
      <div class="pos">${esc(d.position)}</div>
      <h3>${esc(d.card.name)} ${d.reversed ? '<span class="rev-tag">Reversed</span>' : ""}</h3>
      <div class="kw">${esc(d.card.keywords)}</div>
      <p>${esc(d.reversed ? d.card.reversed : d.card.upright)}</p>
    </div>`).join("");
}

function renderReading() {
  $("reading").classList.remove("hidden");
  $("readingIntention").textContent = current.intention ? `“${current.intention}”` : "No question spoken. An open reading.";
  $("readingIntention").classList.toggle("hidden", false);
  $("readingList").innerHTML = readingHTML(current);
  $("readingSummary").innerHTML = summarize(current.draws);
  $("saveBtn").disabled = false;
  $("saveBtn").textContent = "Keep in journal";
  $("reading").scrollIntoView({ behavior: "smooth", block: "start" });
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
function saveJournal(list) { localStorage.setItem(JOURNAL_KEY, JSON.stringify(list)); }

function saveCurrent() {
  if (!current) return;
  const list = loadJournal();
  list.unshift({
    spreadKey: current.spreadKey,
    intention: current.intention,
    date: current.date,
    draws: current.draws.map((d) => ({ id: d.card.id, reversed: d.reversed, position: d.position }))
  });
  saveJournal(list);
  $("saveBtn").disabled = true;
  $("saveBtn").textContent = "Kept";
  renderJournal();
}

function hydrate(entry) {
  const byId = Object.fromEntries(DECK.map((c) => [c.id, c]));
  return { ...entry, draws: entry.draws.map((d) => ({ ...d, card: byId[d.id] })) };
}

function renderJournal() {
  const list = loadJournal();
  const el = $("journalList");
  if (!list.length) { el.innerHTML = '<p class="muted">No readings kept yet.</p>'; return; }
  el.innerHTML = list.map((raw, i) => {
    const e = hydrate(raw);
    const when = new Date(e.date).toLocaleString();
    const cards = e.draws.map((d) => `${esc(d.card.name)}${d.reversed ? " ℞" : ""}`).join(" · ");
    return `
      <details class="journal-entry">
        <summary>
          <span class="date">${esc(when)}</span> — ${esc(SPREADS[e.spreadKey]?.name || "")}
          ${e.intention ? `<br><i>“${esc(e.intention)}”</i>` : ""}
          <br><small>${cards}</small>
        </summary>
        ${readingHTML(e)}
        <button class="cta-text del" data-i="${i}">Delete</button>
      </details>`;
  }).join("");
  el.querySelectorAll(".del").forEach((b) => b.addEventListener("click", () => {
    const l = loadJournal();
    l.splice(Number(b.dataset.i), 1);
    saveJournal(l);
    renderJournal();
  }));
}

// ---------- wire up ----------
initSpreads();
renderJournal();
$("drawBtn").addEventListener("click", draw);
$("deckStack").addEventListener("click", draw);
$("revealBtn").addEventListener("click", revealAll);
$("saveBtn").addEventListener("click", saveCurrent);
$("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(readingText(current));
    $("copyBtn").textContent = "Copied";
    setTimeout(() => ($("copyBtn").textContent = "Copy reading"), 1500);
  } catch {
    alert(readingText(current));
  }
});
