/* Tree Medium Patti: cookie-free Vercel analytics, free-reading requests, and the weekly free gifts. */

/* Amazon Associates tracking ID (e.g. "treemedium-20"). Leave empty until Patti's account is approved. */
const AMAZON_TAG = "treemedium-20";
(() => {
  // Cookie-free, aggregate page-view analytics on the live site only.
  if (!["", "localhost", "127.0.0.1"].includes(window.location.hostname)) {
    window.va = window.va || function vercelAnalyticsQueue() {
      (window.vaq = window.vaq || []).push(arguments);
    };
    const analytics = document.createElement("script");
    analytics.defer = true;
    analytics.src = "/_vercel/insights/script.js";
    document.head.append(analytics);
  }

})();

/* Free gifts: reading requests (/reading), the free reading drawing (/win), and the Wednesday clearing list (/clearing).
   1. Saved to the site's own private list (api/entry.js), which Patti reads at /names,
      once the free storage is connected in Vercel.
   2. Until then (or if that fails), emailed to Patti through FormSubmit.
   3. If neither works, the visitor's own email app opens with the entry already written. */
const ENTRY_INBOX = "treemedium@proton.me"; // shown to visitors for the email fallback
// FormSubmit delivers to Patti's Gmail (Proton filtered FormSubmit's activation email).
// After activation, FormSubmit offers a random alias that can replace this address.
const FORM_INBOX = "pruss5@gmail.com";
(() => {
  const form = document.querySelector("[data-weekly]");
  if (!form) return;
  const kind = form.dataset.weekly; // "request", "drawing" or "clearing"
  const status = form.querySelector("[data-status]");
  const button = form.querySelector("[data-enter]");
  const buttonLabel = button.textContent;
  const done = document.querySelector("[data-done]");
  const clean = (value) => value.trim().replace(/\s+/g, " ");
  const emailOk = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  const nameOk = (value) => /^[\p{L}][\p{L}'’.\- ]{0,29}$/u.test(value);

  // Pacific Time. Drawing: each week runs Sunday through Saturday 11:59 p.m.; winners drawn any day.
  // Clearing: names received through Tuesday go into that Wednesday's recording.
  const zone = "America/Los_Angeles";
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const target = kind === "drawing" ? 0 : 3;
  const today = days.indexOf(new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short" }).format(new Date()));
  const when = new Date(Date.now() + ((target - today + 7) % 7 || 7) * 86400000);
  const dayLabel = kind === "drawing"
    ? `week ending Saturday, ${new Intl.DateTimeFormat("en-US", { timeZone: zone, month: "long", day: "numeric" }).format(new Date(when - 86400000))}`
    : `Wednesday, ${new Intl.DateTimeFormat("en-US", { timeZone: zone, month: "long", day: "numeric" }).format(when)}`;
  document.querySelectorAll("[data-day]").forEach((el) => { el.textContent = dayLabel; });

  // Read what was typed, or return a friendly problem to show.
  const read = () => {
    const e = form.elements;
    const first = clean(e.first.value);
    const email = e.email.value.trim();
    if (kind === "request") {
      const initial = clean(e.initial.value).replace(/\.$/, "").toLocaleUpperCase("en-US");
      if (!nameOk(first)) return { problem: "Please add your first name." };
      if (!/^\p{L}$/u.test(initial)) return { problem: "Please add the first letter of your last name." };
      if (!emailOk(email)) return { problem: "Please check your email address. That’s where Patti sends your reading." };
      if (!e.agree.checked) return { problem: "Please tick the box to send your request." };
      return {
        payload: { kind, first, initial, email, agree: true },
        subject: `Free reading request: ${first} ${initial}.`,
        fields: { name: `${first} ${initial}.`, email, request: "Free reading (by donation)", agreed: "18+, agrees to the terms" },
      };
    }
    if (kind === "drawing") {
      const initial = clean(e.initial.value).replace(/\.$/, "").toLocaleUpperCase("en-US");
      if (!nameOk(first)) return { problem: "Please add your first name." };
      if (!/^\p{L}$/u.test(initial)) return { problem: "Please add the first letter of your last name." };
      if (!emailOk(email)) return { problem: "Please check your email address. That’s how Patti reaches the winner." };
      if (!e.agree.checked) return { problem: "Please tick the box to enter." };
      return {
        payload: { kind, first, initial, email, agree: true },
        subject: `Drawing entry: ${first} ${initial}. (${dayLabel})`,
        fields: { name: `${first} ${initial}.`, email, drawing: dayLabel, agreed: "18+, agrees to the giveaway rules, OK to post the reading under a reading code" },
      };
    }
    const wish = clean(e.wish.value).slice(0, 200);
    if (!nameOk(first)) return { problem: "Please add a first name." };
    if (email && !emailOk(email)) return { problem: "Please check the email address, or leave it empty." };
    const fields = { name: first, clearing: dayLabel };
    if (wish) fields["to clear (private)"] = wish;
    if (email) fields.email = email;
    return { payload: { kind, first, wish, email }, subject: `Clearing name: ${first} (${dayLabel})`, fields };
  };

  form.addEventListener("input", () => { status.textContent = ""; });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const entry = read();
    if (entry.problem) {
      status.textContent = entry.problem;
      return;
    }
    const finish = () => {
      form.hidden = true;
      done.hidden = false;
      done.focus();
      if (window.va) window.va("event", { name: `${kind}-entry` });
    };
    // Bots fill every field, including the hidden one; let them think it worked.
    if (form.elements.website.value) { finish(); return; }

    status.textContent = "";
    button.disabled = true;
    button.textContent = { request: "Sending…", drawing: "Entering…" }[kind] || "Adding…";
    try {
      const saved = await fetch("/api/entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...entry.payload, website: "" }),
      }).catch(() => null);
      const savedResult = saved ? await saved.json().catch(() => ({})) : {};
      if (saved && saved.ok && savedResult.ok) { finish(); return; }
      // A problem with what was typed (or too many tries): show it and let them fix it.
      if (saved && (saved.status === 400 || saved.status === 429)) {
        button.disabled = false;
        button.textContent = buttonLabel;
        status.textContent = savedResult.message || "Please check the form and try again.";
        return;
      }
      const response = await fetch(`https://formsubmit.co/ajax/${FORM_INBOX}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ _subject: entry.subject, _template: "table", _captcha: "false", ...entry.fields }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || String(result.success) !== "true") throw new Error(result.message || "not sent");
      finish();
    } catch {
      button.disabled = false;
      button.textContent = buttonLabel;
      const bodyText = Object.entries(entry.fields).map(([k, v]) => `${k}: ${v}`).join("\n");
      status.innerHTML = "";
      status.append("One more step: ", Object.assign(document.createElement("a"), {
        href: `mailto:${ENTRY_INBOX}?subject=${encodeURIComponent(entry.subject)}&body=${encodeURIComponent(bodyText)}`,
        textContent: "tap here to send it to Patti by email.",
      }));
    }
  });
})();

/* Under the canopy: sky that changes with scroll, sunlight that follows the visitor,
   fireflies, and the "feel the tree, then ask" hold ritual. */
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;

  // 1. Dawn → morning → golden hour → twilight as the visitor scrolls.
  const sky = [
    [0, [251, 240, 234]],
    [0.3, [250, 246, 241]],
    [0.58, [251, 241, 226]],
    [0.85, [243, 237, 247]],
    [1, [238, 232, 245]],
  ];
  const skyAt = (t) => {
    for (let i = 1; i < sky.length; i += 1) {
      const [t1, c1] = sky[i];
      const [t0, c0] = sky[i - 1];
      if (t <= t1) {
        const k = (t - t0) / (t1 - t0);
        return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
      }
    }
    return sky[sky.length - 1][1];
  };
  let skyQueued = false;
  const paintSky = () => {
    skyQueued = false;
    const max = root.scrollHeight - window.innerHeight;
    const t = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    root.style.setProperty("--sky", `rgb(${skyAt(t).join(" ")})`);
  };
  const queueSky = () => {
    if (!skyQueued) { skyQueued = true; requestAnimationFrame(paintSky); }
  };
  window.addEventListener("scroll", queueSky, { passive: true });
  window.addEventListener("resize", queueSky);
  paintSky();

  // 2. A soft patch of sunlight wanders slowly across the page on its own.
  const sun = document.querySelector(".sunlight");
  const canopy = document.querySelector(".canopy");
  if (sun && !reduceMotion) {
    const t0 = performance.now();
    let running = false;
    const frame = (now) => {
      if (document.hidden) { running = false; return; }
      const s = (now - t0) / 1000;
      const x = window.innerWidth * (0.5 + 0.4 * Math.sin(s / 19));
      const y = window.innerHeight * (0.45 + 0.35 * Math.sin(s / 27 + 1.3));
      sun.style.setProperty("--lx", `${x.toFixed(1)}px`);
      sun.style.setProperty("--ly", `${y.toFixed(1)}px`);
      if (canopy) {
        canopy.style.setProperty("--px", (x / window.innerWidth - 0.5).toFixed(3));
        canopy.style.setProperty("--py", (y / window.innerHeight - 0.5).toFixed(3));
      }
      requestAnimationFrame(frame);
    };
    const start = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
    document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
    start();
  }

  // 3. Fireflies in KELA's night sky, each with its own path and rhythm.
  document.querySelectorAll(".fireflies i").forEach((fly, i) => {
    const rand = (min, max) => (min + Math.random() * (max - min)).toFixed(1);
    fly.style.setProperty("--x", `${rand(4, 96)}%`);
    fly.style.setProperty("--y", `${rand(8, 92)}%`);
    fly.style.setProperty("--d", `${rand(7, 13)}s`);
    fly.style.setProperty("--delay", `${rand(-12, 0)}s`);
    fly.style.setProperty("--dx", `${rand(-40, 40)}px`);
    fly.style.setProperty("--dy", `${rand(-45, 20)}px`);
    if (i % 3 === 0) fly.style.width = fly.style.height = "3px";
  });

  // 4. Feel the tree, then ask: hold for one slow breath.
  const tree = document.querySelector("[data-ask]");
  const answer = document.querySelector("[data-ask-answer]");
  const help = document.querySelector("[data-ask-help]");
  if (!tree || !answer) return;
  const HOLD_MS = 3200;
  let progress = 0;
  let holding = false;
  let asked = false;
  let last = 0;
  let ticking = false;

  answer.hidden = true;
  const setP = (p) => { progress = p; tree.style.setProperty("--p", p.toFixed(3)); };

  const complete = () => {
    asked = true;
    holding = false;
    setP(1);
    tree.classList.add("is-asked");
    answer.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => answer.classList.add("is-shown")));
    if (help) help.textContent = "Thank you. The trees heard you.";
    if (navigator.vibrate) navigator.vibrate(30);
  };

  const tick = (now) => {
    const dt = Math.min(64, now - last);
    last = now;
    if (asked) { ticking = false; return; }
    if (holding) setP(Math.min(1, progress + dt / HOLD_MS));
    else setP(Math.max(0, progress - dt / 700));
    if (progress >= 1) { complete(); ticking = false; return; }
    if (!holding && progress <= 0) { ticking = false; return; }
    requestAnimationFrame(tick);
  };
  const begin = () => {
    if (asked) return;
    holding = true;
    if (help) help.textContent = "Breathe in… feel the tree…";
    if (reduceMotion) { complete(); return; }
    if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); }
  };
  const release = () => {
    if (!holding || asked) return;
    holding = false;
    if (help) help.textContent = "Keep holding until the circle of light closes.";
  };

  tree.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    tree.setPointerCapture?.(event.pointerId);
    begin();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => tree.addEventListener(type, release));
  tree.addEventListener("contextmenu", (event) => event.preventDefault());
  tree.addEventListener("keydown", (event) => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); begin(); }
  });
  tree.addEventListener("keyup", (event) => {
    if (event.key === " " || event.key === "Enter") release();
  });
  // Screen readers and switch devices "click" without holding: let them ask in one step.
  tree.addEventListener("click", (event) => { if (event.detail === 0 && !asked && !holding) complete(); });
})();

/* Tap-to-play YouTube: nothing loads from YouTube until the visitor presses play. */
document.querySelectorAll("[data-video]").forEach((button) => {
  button.addEventListener("click", () => {
    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(button.dataset.video)}?autoplay=1&rel=0`;
    frame.title = button.dataset.videoTitle || "YouTube video";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    button.replaceWith(frame);
    frame.focus();
  });
});

/* Self-care links: add Patti's Amazon Associates tag to every product search link. */
if (AMAZON_TAG) {
  document.querySelectorAll("[data-amazon]").forEach((link) => {
    const url = new URL(link.href);
    url.searchParams.set("tag", AMAZON_TAG);
    link.href = url.href;
  });
}

/* Home scenes: header tone follows the scene under it; content rises in as each scene arrives. */
(() => {
  const top = document.querySelector("[data-top]");
  const scenes = [...document.querySelectorAll("[data-theme]")];
  if (!scenes.length) return;

  if (top) {
    const toneAt = () => {
      const y = top.getBoundingClientRect().bottom - 8;
      const under = scenes.find((s) => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
      top.classList.toggle("on-light", under?.dataset.theme === "light");
      top.classList.toggle("is-scrolled", window.scrollY > 40);
    };
    let queued = false;
    window.addEventListener("scroll", () => {
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; toneAt(); }); }
    }, { passive: true });
    window.addEventListener("resize", toneAt);
    toneAt();
  }

  const reveal = (el) => {
    el.classList.add("is-in");
    el.querySelectorAll("[data-reveal]").forEach((item, i) => { item.style.transitionDelay = `${Math.min(i, 6) * 0.12}s`; });
  };
  const targets = [...document.querySelectorAll(".scene, .panel")];
  if (!("IntersectionObserver" in window)) { targets.forEach(reveal); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { reveal(entry.target); io.unobserve(entry.target); }
    });
  }, { threshold: 0.18 });
  targets.forEach((el) => io.observe(el));
})();

/* Tree watermarks: each branch drifts and sways a little as its scene scrolls past. */
(() => {
  const branches = [...document.querySelectorAll("[data-branch]")];
  if (!branches.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let queued = false;
  const update = () => {
    queued = false;
    const vh = window.innerHeight;
    for (const branch of branches) {
      const box = branch.parentElement.getBoundingClientRect();
      if (box.bottom < -vh || box.top > 2 * vh) continue;
      // -1 when the scene is a screen below, 0 when centered, +1 a screen above.
      const t = Math.max(-1.5, Math.min(1.5, (vh / 2 - (box.top + box.height / 2)) / vh));
      const center = branch.classList.contains("branch-center");
      branch.style.setProperty("--y", `${(t * (center ? -40 : -90)).toFixed(1)}px`);
      branch.style.setProperty("--sway", `${(t * (center ? 8 : 7)).toFixed(2)}deg`);
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  update();
})();

/* "Email Patti": opens the visitor's email app if they have one, and always copies the address,
   so people who use email in a browser (Proton, Gmail, Outlook web) can paste it. */
(() => {
  const links = document.querySelectorAll("[data-copy-email]");
  if (!links.length) return;
  const note = document.querySelector("[data-copied-note]");
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    try {
      const area = Object.assign(document.createElement("textarea"), { value: text });
      area.style.position = "fixed"; area.style.opacity = "0";
      document.body.append(area); area.select();
      const ok = document.execCommand("copy"); area.remove(); return ok;
    } catch { return false; }
  };
  links.forEach((link) => link.addEventListener("click", async () => {
    const address = link.dataset.copyEmail;
    const ok = await copy(address);
    if (note) note.textContent = ok
      ? `Email address copied: ${address}. If no email app opened, paste it into a new email with a few times that work for you.`
      : `Write to ${address} with a few times that work for you.`;
  }));
})();

/* Header menu: close it on Escape, on a tap outside, or after choosing a page. */
document.querySelectorAll("[data-menu]").forEach((menu) => {
  const close = () => { menu.open = false; };
  document.addEventListener("click", (event) => { if (menu.open && !menu.contains(event.target)) close(); });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) { close(); menu.querySelector("summary").focus(); }
  });
  menu.querySelectorAll(".top-menu-panel a").forEach((link) => link.addEventListener("click", close));
});

/* Booking pop-up (home page): how Patti reads, then name, email and two questions.
   The questions are saved to Patti's private list (/names, via api/entry.js) first,
   then the visitor continues to the $44 Stripe checkout with their email filled in.
   Any link to /#book opens it; /session and /book redirect here. */
const SESSION_CHECKOUT = "https://buy.stripe.com/9B6bJ1gkX2FF53L49Ic7u0d";
(() => {
  const dialog = document.querySelector("[data-book-dialog]");
  if (!dialog) return;
  const form = dialog.querySelector("[data-book-form]");
  const status = dialog.querySelector("[data-book-status]");
  const button = dialog.querySelector("[data-book-submit]");
  const label = button.textContent;
  let opener = null;

  const open = () => {
    if (dialog.open) return;
    opener = document.activeElement;
    dialog.showModal();
    document.documentElement.classList.add("book-open");
    if (window.va) window.va("event", { name: "book-open" });
  };
  const close = () => { if (dialog.open) dialog.close(); };
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("book-open");
    if (window.location.hash === "#book") history.replaceState(null, "", window.location.pathname + window.location.search);
    if (opener && opener.focus) opener.focus();
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href="/#book"], a[href="#book"], [data-book-open]');
    if (!link) return;
    event.preventDefault();
    const menu = link.closest("[data-menu]");
    if (menu) menu.open = false;
    open();
  });
  dialog.querySelector("[data-book-close]").addEventListener("click", close);
  // A click on the dimmed backdrop (outside the card) closes it.
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  if (["#book", "#booking-terms"].includes(window.location.hash)) open();
  window.addEventListener("hashchange", () => { if (window.location.hash === "#book") open(); });

  const clean = (v) => v.trim().replace(/\s+/g, " ");
  const nameOk = (v, max) => new RegExp(`^[\\p{L}][\\p{L}'’.\\- ]{0,${max - 1}}$`, "u").test(v);
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const toCheckout = (email) => { window.location.href = `${SESSION_CHECKOUT}?prefilled_email=${encodeURIComponent(email)}`; };

  form.addEventListener("input", () => { status.textContent = ""; });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const e = form.elements;
    const first = clean(e.first.value), last = clean(e.last.value), email = e.email.value.trim();
    const q1 = e.q1.value.trim(), q2 = e.q2.value.trim();
    const problem = !nameOk(first, 30) ? "Please add your first name."
      : !nameOk(last, 40) ? "Please add your last name."
      : !emailOk(email) ? "Please check your email address. That’s where Patti sends your video."
      : q1.length < 3 ? "Please write your first question."
      : q2.length < 3 ? "Please write your second question."
      : !e.agree.checked ? "Please tick the box to continue." : "";
    if (problem) { status.textContent = problem; return; }
    if (e.website.value) { toCheckout(email); return; } // bots fill the hidden field

    button.disabled = true;
    button.textContent = "Saving your questions…";
    const payload = { kind: "session", first, last, email, q1, q2, agree: true, website: "" };
    try {
      const saved = await fetch("/api/entry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => null);
      const result = saved ? await saved.json().catch(() => ({})) : {};
      if (saved && saved.ok && result.ok) {
        if (window.va) window.va("event", { name: "book-questions" });
        toCheckout(email);
        return;
      }
      if (saved && (saved.status === 400 || saved.status === 429)) {
        status.textContent = result.message || "Please check the form and try again.";
        button.disabled = false;
        button.textContent = label;
        return;
      }
      // Storage unavailable: email the questions to Patti instead, then continue.
      const mailed = await fetch(`https://formsubmit.co/ajax/${FORM_INBOX}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ _subject: `Session booking: ${first} ${last}`, _template: "table", _captcha: "false", name: `${first} ${last}`, email, "question 1": q1, "question 2": q2, agreed: "18+, agrees to the terms" }),
      });
      const mailedResult = await mailed.json().catch(() => ({}));
      if (!mailed.ok || String(mailedResult.success) !== "true") throw new Error("not sent");
      toCheckout(email);
    } catch {
      button.disabled = false;
      button.textContent = label;
      status.textContent = `We couldn’t save your questions just now. Please try again, or email them to ${ENTRY_INBOX} after you book.`;
    }
  });
})();
