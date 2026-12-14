/* Patti's private weekly lists (/names). The password stays in this browser tab only. */
(() => {
  const login = document.querySelector("[data-names-login]");
  const form = document.querySelector("[data-names-form]");
  const status = document.querySelector("[data-names-status]");
  const lists = document.querySelector("[data-names-lists]");
  if (!form) return;
  const KEY = "kela-names-password";
  const chosen = { clearing: "", drawing: "" };
  let data = null;

  const dayLabel = (day, weekday, shift = 0) => `${weekday}, ${new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" }).format(new Date(Date.parse(`${day}T12:00:00Z`) + shift * 86400000))}`;
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text != null ? { textContent: text } : {});

  async function load() {
    const password = sessionStorage.getItem(KEY);
    if (!password) return;
    status.textContent = "Opening…";
    const query = new URLSearchParams(Object.entries(chosen).filter(([, v]) => v));
    try {
      const response = await fetch(`/api/names?${query}`, { headers: { "x-names-password": password }, cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        if (response.status === 401) sessionStorage.removeItem(KEY);
        status.textContent = result.message || "Couldn’t open the lists. Please try again.";
        login.hidden = false;
        lists.hidden = true;
        return;
      }
      data = result;
      status.textContent = "";
      login.hidden = true;
      lists.hidden = false;
      render();
    } catch {
      status.textContent = "Couldn’t reach the site. Check your connection and try again.";
    }
  }

  function fillWeeks(kind, weekday, shift = 0) {
    const select = document.querySelector(`[data-week="${kind}"]`);
    select.replaceChildren(...data[kind].weeks.map((day) => {
      const option = el("option", "", dayLabel(day, weekday, shift));
      option.value = day;
      option.selected = day === data[kind].week;
      return option;
    }));
  }

  function render() {
    const showNotes = document.querySelector("[data-show-notes]").checked;
    fillWeeks("clearing", "Wednesday");
    fillWeeks("drawing", "Week ending Saturday", -1);

    const clearing = data.clearing.entries;
    document.querySelector('[data-count="clearing"]').textContent = `${clearing.length} ${clearing.length === 1 ? "name" : "names"}`;
    document.querySelector('[data-list="clearing"]').replaceChildren(...clearing.map((entry, i) => {
      const parts = [el("span", "names-first", entry.first)];
      if (showNotes && entry.wish) parts.push(el("span", "names-note", entry.wish));
      return pickRow(i, parts);
    }));
    document.querySelector('[data-empty="clearing"]').hidden = clearing.length > 0;
    const reminders = [...new Set(clearing.map((e) => e.email).filter(Boolean))];
    const copyReminders = document.querySelector('[data-copy="clearing-emails"]');
    copyReminders.hidden = reminders.length === 0;
    copyReminders.textContent = `Copy ${reminders.length} reminder ${reminders.length === 1 ? "email" : "emails"}`;

    const drawing = data.drawing.entries;
    document.querySelector('[data-count="drawing"]').textContent = `${drawing.length} ${drawing.length === 1 ? "entry" : "entries"}`;
    document.querySelector('[data-list="drawing"]').replaceChildren(...drawing.map((entry, i) =>
      pickRow(i, [el("span", "names-first", `${entry.first} ${entry.initial}.`), el("span", "names-email", entry.email)])));
    document.querySelector('[data-empty="drawing"]').hidden = drawing.length > 0;
    document.querySelector("[data-pick]").hidden = drawing.length === 0;
    const sessions = data.session ? data.session.entries : [];
    const whenFull = (iso) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
    document.querySelector('[data-count="session"]').textContent = `${sessions.length} ${sessions.length === 1 ? "booking" : "bookings"}`;
    document.querySelector('[data-list="session"]').replaceChildren(...sessions.map((entry, i) => {
      const qs = el("span", "names-qs", null);
      qs.append(el("span", "names-q", `1. ${entry.q1}`), el("span", "names-q", `2. ${entry.q2}`));
      return pickRow(i, [el("span", "names-first", `${entry.first} ${entry.last}`), el("span", "names-email", `${entry.email} · ${whenFull(entry.at)}`), qs]);
    }));
    document.querySelector('[data-empty="session"]').hidden = sessions.length > 0;
    const requests = data.request.entries;
    const when = (iso) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric" }).format(new Date(iso));
    document.querySelector('[data-count="request"]').textContent = `${requests.length} ${requests.length === 1 ? "request" : "requests"}`;
    document.querySelector('[data-list="request"]').replaceChildren(...requests.map((entry, i) =>
      pickRow(i, [el("span", "names-first", `${entry.first} ${entry.initial}.`), el("span", "names-email", `${entry.email} · ${when(entry.at)}`)])));
    document.querySelector('[data-empty="request"]').hidden = requests.length > 0;

    for (const kind of KINDS) {
      document.querySelector(`[data-select-all="${kind}"]`).checked = false;
      document.querySelector(`[data-select-all-wrap="${kind}"]`).hidden = data[kind].entries.length === 0;
      updateClear(kind);
    }
    document.querySelector("[data-winner]").hidden = true;
    document.querySelector('[data-copy="winner-email"]').hidden = true;
  }

  // Checkboxes on both lists. Each list's Clear button counts its checked names and only shows when one is checked.
  const KINDS = ["session", "request", "clearing", "drawing"];
  const NOTE = { session: "session-emails", request: "request-emails", clearing: "clearing-emails", drawing: "winner-email" };
  const LIST_NAME = { session: "Session bookings", request: "Reading requests", clearing: "Clearing", drawing: "drawing" };
  function pickRow(index, parts) {
    const li = el("li", "names-pick", null);
    const label = el("label", "", null);
    const box = el("input", "", null);
    box.type = "checkbox";
    box.dataset.entry = String(index);
    const who = el("span", "", null);
    who.append(...parts);
    label.append(box, who);
    li.append(label);
    return li;
  }
  const checkedEntries = (kind) => [...document.querySelectorAll(`[data-list="${kind}"] input:checked`)].map((box) => data[kind].entries[Number(box.dataset.entry)]);
  function updateClear(kind) {
    const count = checkedEntries(kind).length;
    const button = document.querySelector(`[data-clear="${kind}"]`);
    button.hidden = count === 0;
    button.textContent = `Clear ${count} checked`;
    if (kind === "request" || kind === "session") {
      const copyButton = document.querySelector(`[data-copy="${kind}-emails"]`);
      copyButton.hidden = count === 0;
      copyButton.textContent = `Copy ${count} checked ${count === 1 ? "email" : "emails"}`;
    }
    const boxes = document.querySelectorAll(`[data-list="${kind}"] input`);
    document.querySelector(`[data-select-all="${kind}"]`).checked = boxes.length > 0 && count === boxes.length;
  }

  // Remove the checked names from one list, then reload.
  async function change(kind, entries) {
    status.textContent = "";
    const note = document.querySelector(`[data-copied="${NOTE[kind]}"]`);
    try {
      const response = await fetch("/api/names", {
        method: "POST",
        headers: { "x-names-password": sessionStorage.getItem(KEY) || "", "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove", kind, week: data[kind].week, entries }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) { note.textContent = result.message || "Couldn’t change the list. Please try again."; return; }
      if (kind === "clearing" || kind === "drawing") chosen[kind] = data[kind].week;
      await load();
    } catch {
      note.textContent = "Couldn’t reach the site. Check your connection and try again.";
    }
  }

  for (const kind of KINDS) {
    document.querySelector(`[data-list="${kind}"]`).addEventListener("change", () => updateClear(kind));
    document.querySelector(`[data-select-all="${kind}"]`).addEventListener("change", (event) => {
      document.querySelectorAll(`[data-list="${kind}"] input`).forEach((box) => { box.checked = event.target.checked; });
      updateClear(kind);
    });
    document.querySelector(`[data-clear="${kind}"]`).addEventListener("click", () => {
      const entries = checkedEntries(kind);
      if (!entries.length) return;
      const who = entries.map((e) => (kind === "clearing" ? e.first : kind === "session" ? `${e.first} ${e.last}` : `${e.first} ${e.initial}.`)).join(", ");
      const where = kind === "request" || kind === "session" ? `the ${LIST_NAME[kind]} list` : `this week’s ${LIST_NAME[kind]} list`;
      if (confirm(`Clear ${who} from ${where}? This can’t be undone.`)) change(kind, entries);
    });
  }

  const copy = async (text, which) => {
    const note = document.querySelector(`[data-copied="${which}"]`);
    try { await navigator.clipboard.writeText(text); note.textContent = "Copied."; }
    catch { window.prompt("Copy this:", text); }
    setTimeout(() => { note.textContent = ""; }, 2500);
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sessionStorage.setItem(KEY, form.elements.password.value);
    form.elements.password.value = "";
    load();
  });

  document.querySelectorAll("[data-week]").forEach((select) => {
    select.addEventListener("change", () => { chosen[select.dataset.week] = select.value; load(); });
  });
  document.querySelector("[data-show-notes]").addEventListener("change", () => data && render());

  let winner = null;
  document.querySelector("[data-pick]").addEventListener("click", () => {
    const entries = data.drawing.entries;
    if (!entries.length) return;
    // A fair, random pick using the browser's secure random numbers.
    const pick = new Uint32Array(1);
    crypto.getRandomValues(pick);
    winner = entries[pick[0] % entries.length];
    document.querySelector("[data-winner-name]").textContent = `${winner.first} ${winner.initial}.`;
    document.querySelector("[data-winner-email]").textContent = winner.email;
    document.querySelector("[data-winner]").hidden = false;
    document.querySelector('[data-copy="winner-email"]').hidden = false;
  });

  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.copy === "winner-email" && winner) copy(winner.email, "winner-email");
      if (button.dataset.copy === "session-emails") copy([...new Set(checkedEntries("session").map((e) => e.email))].join(", "), "session-emails");
      if (button.dataset.copy === "request-emails") copy([...new Set(checkedEntries("request").map((e) => e.email))].join(", "), "request-emails");
      if (button.dataset.copy === "clearing-emails") copy([...new Set(data.clearing.entries.map((e) => e.email).filter(Boolean))].join(", "), "clearing-emails");
    });
  });

  document.querySelector("[data-lock]").addEventListener("click", () => {
    sessionStorage.removeItem(KEY);
    data = null;
    lists.hidden = true;
    login.hidden = false;
    window.scrollTo(0, 0);
  });

  load();
})();
