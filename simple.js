/* Tree Medium Patti: booking window + cookie-free Vercel analytics. */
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
  const payLabel = "Continue to Payment · $44";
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
    pay.textContent = payLabel;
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
    pay.textContent = payLabel;
  });
})();
