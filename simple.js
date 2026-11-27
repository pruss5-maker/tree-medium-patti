/* Tree Medium Patti: booking window + cookie-free Vercel analytics. */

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

  const paymentUrl = "https://buy.stripe.com/28E5kDecPeon1Rz6hQc7u05";
  const payLabel = 'Continue to Payment <span class="pay-price">$44</span>';
  const modal = document.querySelector("[data-modal]");
  const dialog = document.querySelector("[data-dialog]");
  const form = document.querySelector("[data-form]");
  const status = document.querySelector("[data-status]");
  const pay = document.querySelector("[data-pay]");
  if (!modal || !dialog || !form || !pay) return;

  let lastFocus = null;
  const clean = (value) => value.trim().replace(/\s+/g, " ");

  const open = () => {
    lastFocus = document.activeElement;
    form.reset();
    status.textContent = "";
    pay.disabled = false;
    pay.innerHTML = payLabel;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => form.elements.first.focus());
  };

  const close = () => {
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (window.location.hash === "#book" || window.location.hash === "#booking-terms") {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    if (lastFocus instanceof HTMLElement) lastFocus.focus();
  };

  document.querySelectorAll("[data-book]").forEach((button) => button.addEventListener("click", open));
  modal.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", close));

  // Old links (/#booking-terms) and new ones (/#book) both open the booking window.
  const openFromHash = () => {
    if (["#book", "#booking-terms"].includes(window.location.hash) && modal.hidden) open();
  };
  window.addEventListener("hashchange", openFromHash);
  openFromHash();

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") return close();
    if (event.key !== "Tab") return;
    const items = [...dialog.querySelectorAll("a[href], button:not([disabled]), input")];
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  form.addEventListener("input", () => { status.textContent = ""; });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const first = clean(form.elements.first.value);
    const initial = clean(form.elements.initial.value).replace(/\.$/, "").toLocaleUpperCase("en-US");
    const email = form.elements.email.value.trim();

    let problem = "";
    if (!/^[\p{L}][\p{L}'’.\- ]{0,29}$/u.test(first)) problem = "Please add your first name.";
    else if (!/^\p{L}$/u.test(initial)) problem = "Please add the first letter of your last name.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) problem = "Please check your email address. Your reading is sent there.";
    else if (!form.elements.agree.checked) problem = "Please tick the box to agree to the booking terms.";
    if (problem) {
      status.textContent = problem;
      return;
    }

    pay.disabled = true;
    pay.textContent = "Opening secure payment…";
    // Stripe's client_reference_id allows only letters, numbers, dashes and underscores,
    // so "John S." becomes "John-S". Patti sees it on the payment notification.
    const reference = `${first}-${initial}`
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "tree-reading";
    window.location.assign(`${paymentUrl}?client_reference_id=${encodeURIComponent(reference)}&prefilled_email=${encodeURIComponent(email)}`);
  });

  // Coming back from Stripe with the Back button restores the page; unstick the button.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    pay.disabled = false;
    pay.innerHTML = payLabel;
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
