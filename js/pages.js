/* ==========================================================================
   APPEX AI · Cinema v2 · pages.js  (account flow, no dependencies)
   Carries ?objective= and ?plan= from page to page. Anything that came from
   the URL is written with .value / .textContent only, never as HTML.
   Nothing here authenticates, stores data or takes a payment.
   ========================================================================== */
const PLANS = {
  scout: { name: "Scout", price: "97", rooms: "10", credits: "30" },
  hunter: { name: "Hunter", price: "297", rooms: "50", credits: "120" },
  appex: { name: "APPEX AI", price: "597", rooms: "200", credits: "620" },
  predator: { name: "Predator", price: "1,297", rooms: "1,000", credits: "1,745" },
};
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const q = new URLSearchParams(location.search);
const clean = (v, n) => (v || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const state = {
  objective: clean(q.get("objective"), 400),
  plan: PLANS[q.get("plan")] ? q.get("plan") : "",
  email: clean(q.get("email"), 120),
};

/* objective: editable field + read-only echoes */
const field = $("[data-objective-field]");
if (field) { field.value = state.objective; field.addEventListener("input", () => { state.objective = clean(field.value, 400); carry(); }); }
$$("[data-objective-text]").forEach((el) => { el.textContent = state.objective || el.dataset.empty || ""; el.classList.toggle("is-empty", !state.objective); });

/* plan summary */
const p = PLANS[state.plan];
$$("[data-plan-panel]").forEach((el) => { el.hidden = !p; });
$$("[data-noplan]").forEach((el) => { el.hidden = !!p; });
if (p) for (const k of Object.keys(p)) $$("[data-plan-" + k + "]").forEach((el) => { el.textContent = p[k]; });

/* email echo */
$$("[data-email-text]").forEach((el) => { el.textContent = state.email || "your inbox"; });
$$("[data-email-field]").forEach((el) => { el.value = state.email; });

/* links that carry the flow forward keep objective + plan */
function withState(href, extra = {}) {
  const u = new URL(href, location.href);
  const all = { objective: state.objective, plan: state.plan, ...extra };
  for (const [k, v] of Object.entries(all)) if (v) u.searchParams.set(k, v);
  return u.pathname.split("/").pop() + u.search;
}
function carry() { $$("a[data-carry]").forEach((a) => { a.href = withState(a.dataset.carry); }); }
carry();

/* forms: data-next goes to the next screen; a form without data-next just explains */
$$("form").forEach((f) => f.addEventListener("submit", (e) => {
  e.preventDefault();
  if (f.dataset.match) {                                         // reset password
    const [a, b] = $$("input[type=password]", f);
    if (a.value.length < 12 || a.value !== b.value) { b.setCustomValidity(a.value.length < 12 ? "Use at least 12 characters." : "The passwords don't match."); b.reportValidity(); b.addEventListener("input", () => b.setCustomValidity(""), { once: true }); return; }
  }
  if (f.dataset.next) {
    const email = $("input[type=email]", f);
    location.href = withState(f.dataset.next, email ? { email: clean(email.value, 120) } : {});
    return;
  }
  const status = $("[data-status]", f.parentElement) || $("[data-status]");
  if (status) { status.hidden = false; status.focus(); }
}));
