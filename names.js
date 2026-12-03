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
    document.querySelector('[data-list="clearing"]').replaceChildren(...clearing.map((entry) => {
      const li = el("li", "", null);
      li.append(el("span", "names-first", entry.first));
      if (showNotes && entry.wish) li.append(el("span", "names-note", entry.wish));
      return li;
    }));
    document.querySelector('[data-empty="clearing"]').hidden = clearing.length > 0;
    const reminders = [...new Set(clearing.map((e) => e.email).filter(Boolean))];
    const copyReminders = document.querySelector('[data-copy="clearing-emails"]');
    copyReminders.hidden = reminders.length === 0;
    copyReminders.textContent = `Copy ${reminders.length} reminder ${reminders.length === 1 ? "email" : "emails"}`;

    const drawing = data.drawing.entries;
    document.querySelector('[data-count="drawing"]').textContent = `${drawing.length} ${drawing.length === 1 ? "entry" : "entries"}`;
    document.querySelector('[data-list="drawing"]').replaceChildren(...drawing.map((entry) => {
      const li = el("li", "", null);
      const done = el("button", "names-done", "Done");
      done.type = "button";
      done.addEventListener("click", () => {
        if (confirm(`Mark ${entry.first} ${entry.initial}. as done and take them off this list?`)) change({ action: "remove", entry });
      });
      li.append(el("span", "names-first", `${entry.first} ${entry.initial}.`), el("span", "names-email", entry.email), done);
      return li;
    }));
    document.querySelector('[data-empty="drawing"]').hidden = drawing.length > 0;
    document.querySelector("[data-pick]").hidden = drawing.length === 0;
    document.querySelector("[data-clear]").hidden = drawing.length === 0;
    document.querySelector("[data-winner]").hidden = true;
    document.querySelector('[data-copy="winner-email"]').hidden = true;
  }

  // Remove one drawing entry, or clear the week's whole drawing list, then reload.
  async function change(body) {
    status.textContent = "";
    const note = document.querySelector('[data-copied="winner-email"]');
    try {
      const response = await fetch("/api/names", {
        method: "POST",
        headers: { "x-names-password": sessionStorage.getItem(KEY) || "", "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, week: data.drawing.week }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) { note.textContent = result.message || "Couldn’t change the list. Please try again."; return; }
      chosen.drawing = data.drawing.week;
      await load();
    } catch {
      note.textContent = "Couldn’t reach the site. Check your connection and try again.";
    }
  }

  document.querySelector("[data-clear]").addEventListener("click", () => {
    const count = data.drawing.entries.length;
    if (confirm(`Clear all ${count} ${count === 1 ? "entry" : "entries"} from this week’s drawing list? This can’t be undone.`)) change({ action: "clear" });
  });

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
