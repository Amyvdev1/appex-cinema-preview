/* ==========================================================================
   APPEX AI · Cinema v2 · motion.js  (one small ES module, no dependencies)

   Performance contract
   - Layout is measured once (load, resize, font swap, ResizeObserver) and
     cached as document offsets. A scroll frame does pure math from scrollY
     and writes only CSS variables that changed: no reads, so no thrash.
   - All work is batched into one requestAnimationFrame; listeners are passive.
   - The particle canvas only draws while the hand-off is on screen.
   - The shark video is NEVER paused, by this file or anything else; if a
     browser pauses it (autoplay policy, background tab) we resume it.
   - Reduced motion (html.is-static): no particles, no scroll effects; the
     video still loops.

     data-scene  → --e enter, --x exit, --p travel, --pin (with data-pin)
     data-reveal → --r eased reveal
     data-chars  → hero headline split per character for the intro
     data-drift  → canvas for the shark → radar particle hand-off
     data-magnetic → buttons that lean toward the cursor (fine pointers)
   ========================================================================== */
const root = document.documentElement;
const isStatic = root.classList.contains("is-static");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- 1 · the shark loops forever --------------------------------- */
const video = $(".hero__shark");
const keepPlaying = () => { if (video.paused && video.currentSrc && !window.__filming) video.play().catch(() => {}); };
video.loop = true; video.muted = true;
video.addEventListener("pause", keepPlaying);
video.addEventListener("ended", keepPlaying);
video.addEventListener("canplay", keepPlaying);
document.addEventListener("visibilitychange", keepPlaying);
addEventListener("scroll", keepPlaying, { passive: true });

/* ---------- 2 · interactions (every mode) ------------------------------- */
const objective = $("#objective-input");
const chips = $$(".chip");
chips.forEach((chip) => {
  chip.setAttribute("aria-pressed", "false");
  chip.addEventListener("click", () => {
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    objective.value = chip.lastChild.textContent.trim();
    objective.focus();
  });
});
$$(".scan__form").forEach((f) => f.addEventListener("submit", (e) => e.preventDefault()));
// the hero form submits natively to setup.html?objective=…; Enter submits, Shift+Enter breaks a line
objective.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); objective.form.requestSubmit(); } });
// pricing: a click keeps one tier lit until another is picked
const picks = $$(".plan__pick");
picks.forEach((b) => b.addEventListener("click", () => picks.forEach((o) => o.setAttribute("aria-pressed", String(o === b)))));

if (finePointer && !isStatic) {
  // cursor light on the objective box
  const box = $("[data-objective]");
  box.addEventListener("pointermove", (e) => {
    const r = box.getBoundingClientRect();
    box.style.setProperty("--mx", (e.clientX - r.left) + "px");
    box.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });
  box.addEventListener("pointerenter", () => box.style.setProperty("--lit", "1"));
  box.addEventListener("pointerleave", () => box.style.setProperty("--lit", "0"));
  // magnetic buttons: lean up to 6px toward the cursor
  $$("[data-magnetic]").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.classList.add("is-magnetic");
      b.style.setProperty("--mx", ((e.clientX - r.left) / r.width - .5) * 12 + "px");
      b.style.setProperty("--my", ((e.clientY - r.top) / r.height - .5) * 8 + "px");
    }, { passive: true });
    b.addEventListener("pointerleave", () => { b.classList.remove("is-magnetic"); b.style.setProperty("--mx", "0px"); b.style.setProperty("--my", "0px"); });
  });
}

/* ---------- 3 · hero headline intro (split per character) --------------- */
const title = $("[data-chars]");
if (!isStatic) {
  let i = 0;
  const walk = (node) => [...node.childNodes].forEach((child) => {
    if (child.nodeType !== 3) return walk(child);
    const frag = document.createDocumentFragment();
    child.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) return frag.append(" ");
      const w = document.createElement("span"); w.className = "word";
      for (const c of part) { const s = document.createElement("span"); s.className = "ch"; s.style.setProperty("--i", i++); s.textContent = c; w.append(s); }
      frag.append(w);
    });
    child.replaceWith(frag);
  });
  title.setAttribute("aria-label", title.textContent.replace(/\s+/g, " ").trim());
  walk(title);
  $$(".word", title).forEach((w) => w.setAttribute("aria-hidden", "true"));
}
title.classList.add("is-split");

/* ---------- 4 · finale manta: load only when close ---------------------- */
const manta = $("[data-lazy-video]");
if (manta && !(navigator.connection && navigator.connection.saveData)) {
  new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    $$("source", manta).forEach((s) => { s.src = s.dataset.src; });
    manta.load(); manta.play().catch(() => {});
    io.disconnect();
  }, { rootMargin: "800px 0px" }).observe(manta);
}

/* ---------- 5 · scroll motion ------------------------------------------- */
const scenes = $$("[data-scene]");
const reveals = $$("[data-reveal]");
const footer = $(".site-footer");
const hero = $(".hero");
const scan = $(".scan");
const radar = $("[data-radar]");
const canvas = $("[data-drift]");
const ctx = canvas.getContext("2d");
const blipEls = $$(".radar__blip, .radar__target", radar);

const docTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
const docLeft = (el) => { let x = 0; for (let n = el; n; n = n.offsetParent) x += n.offsetLeft; return x; };
let L = null;                                // cached layout
const last = new Map();                      // last written value per element+prop
const put = (el, prop, v) => { const key = el; let m = last.get(key); if (!m) last.set(key, (m = {})); if (m[prop] !== v) { m[prop] = v; el.style.setProperty(prop, v); } };

function measure() {
  const vh = innerHeight, vw = innerWidth;
  const cs = getComputedStyle(video);
  L = {
    vw, vh,
    scenes: scenes.map((s) => ({ el: s, top: docTop(s), h: s.offsetHeight, pin: s.hasAttribute("data-pin") })),
    reveals: reveals.map((el) => ({ el, top: docTop(el) })),
    radar: { top: docTop(radar), left: docLeft(radar), size: radar.offsetWidth },
    blips: blipEls.map((b) => [parseFloat(b.style.getPropertyValue("--x")) / 100, parseFloat(b.style.getPropertyValue("--y")) / 100]),
    scanIdx: scenes.indexOf(scan),
    footer: footer ? docTop(footer) : 0,
    fit: { cover: cs.objectFit !== "contain", pos: cs.objectPosition.split(" ").map(parseFloat), zoom: parseFloat(getComputedStyle(video.parentElement.parentElement.querySelector(".hero__shark-wrap") || video.parentElement).getPropertyValue("--zoom")) || 1 },
  };
}

/* the shark → radar particle hand-off: particles are sampled from the bright
   pixels of the current video frame, so the cloud starts in the shark's
   exact shape, then streams along curved paths into the radar.            */
let particles = [];
let ratio = 16 / 9;
function sampleShark() {
  if (video.readyState < 2 || !video.videoWidth) return;
  ratio = video.videoWidth / video.videoHeight;
  const w = 320, h = Math.round(w / ratio);
  const off = document.createElement("canvas"); off.width = w; off.height = h;
  const o = off.getContext("2d", { willReadFrequently: true }); o.drawImage(video, 0, 0, w, h);
  const px = o.getImageData(0, 0, w, h).data; const bright = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; if (px[k] + px[k + 1] + px[k + 2] > 210) bright.push([(x + .5) / w, (y + .5) / h]); }
  if (bright.length < 50) return;
  const rand = rng(7);
  particles = Array.from({ length: 2400 }, (_, n) => {
    const [u, v] = bright[Math.floor(rand() * bright.length)];
    return { u: u + (rand() - .5) / w, v: v + (rand() - .5) / h, delay: rand() * .42, toBlip: rand() < .28, blip: n % 8, ang: rand() * Math.PI * 2, rad: Math.sqrt(rand()) * .46,
             bend: rand() - .5, lift: rand(), size: 1.1 + rand() * 1.7, alpha: .6 + rand() * .4, lav: rand() < .35 };
  });
}
function sharkToViewport(p, vw, vh, scale) {
  const box = vw / vh, r = ratio, { cover, pos } = L.fit;
  const wide = cover ? box > r : box < r;
  const dw = wide ? vw : vh * r, dh = wide ? vw / r : vh;
  const x = (vw - dw) * (pos[0] / 100) + p.u * dw, y = (vh - dh) * (pos[1] / 100) + p.v * dh;
  return [vw / 2 + (x - vw / 2) * scale, vh / 2 + (y - vh / 2) * scale];
}
let drifting = false;
function drawDrift(t, pin, rx, ry, R, sharkAlpha) {
  const { vw, vh } = L, dpr = Math.min(2, devicePixelRatio || 1);
  const on = t > 0 && t < 1 && particles.length > 0;
  if (!on) { if (drifting) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.classList.remove("is-on"); drifting = false; } return; }
  if (!drifting) { canvas.classList.add("is-on"); drifting = true; }
  if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) { canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);
  const scale = (1.12 + pin * .18) * L.fit.zoom;
  const cx = rx + R / 2, cy = ry + R / 2;
  ctx.globalCompositeOperation = "lighter";
  for (const p of particles) {
    const u = clamp((t - p.delay) / .58), e = easeInOut(u);
    const [sx, sy] = sharkToViewport(p, vw, vh, scale);
    let ex, ey;
    if (p.toBlip && L.blips[p.blip]) { ex = rx + L.blips[p.blip][0] * R + Math.cos(p.ang) * 3; ey = ry + L.blips[p.blip][1] * R + Math.sin(p.ang) * 3; }
    else { ex = cx + Math.cos(p.ang) * p.rad * R; ey = cy + Math.sin(p.ang) * p.rad * R; }
    const kx = sx + (ex - sx) * .5 + p.bend * vw * .28, ky = sy + (ey - sy) * .18 + p.lift * vh * .12;
    const m = 1 - e, x = m * m * sx + 2 * m * e * kx + e * e * ex, y = m * m * sy + 2 * m * e * ky + e * e * ey;
    const a = u === 0 ? (1 - sharkAlpha) * .95 : Math.min(1, .7 + u * 3) * (1 - smooth(.82, 1, u));
    if (a <= .01) continue;
    ctx.globalAlpha = a * p.alpha;
    ctx.fillStyle = p.lav ? "#C9C2FF" : "#FFFFFF";
    ctx.fillRect(x, y, p.size, p.size);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
}

function update() {
  if (!L) measure();
  const { vw, vh } = L, sy = scrollY;
  put(root, "--sy", clamp(sy / 240).toFixed(3));
  let heroPin = 0, scanP = .5;
  L.scenes.forEach((s, i) => {
    const top = s.top - sy, bottom = top + s.h;
    const p = clamp((vh - top) / (vh + s.h));
    put(s.el, "--e", easeOut(clamp((vh - top) / (vh * .55))).toFixed(3));
    put(s.el, "--x", clamp((vh * .32 - bottom) / (vh * .32)).toFixed(3));
    put(s.el, "--p", p.toFixed(3));
    if (s.pin && s.h > vh * 1.05) { const pin = clamp(-top / (s.h - vh)); put(s.el, "--pin", pin.toFixed(4)); if (s.el === hero) heroPin = pin; }
    if (i === L.scanIdx) scanP = p;
  });
  if (L.footer) put(footer, "--wm", easeOut(clamp((vh - (L.footer - sy)) / (vh * .8))).toFixed(3));
  for (const r of L.reveals) {
    const top = r.top - sy;
    if (top > vh * 1.2 && last.get(r.el)?.["--r"] === "0.000") continue;   // far below and already hidden
    put(r.el, "--r", easeOut(clamp((vh * .92 - top) / (vh * .42))).toFixed(3));
  }
  // hand-off: from 28% of the first screen until the radar is centred
  const R = L.radar.size;
  const rTop = L.radar.top - sy + (scanP - .5) * -70;      // matches .radar parallax in CSS
  const start = vh * .28, end = L.radar.top + R / 2 - vh / 2;
  const t = clamp((sy - start) / Math.max(1, end - start));
  if (t <= 0) particles = [];
  else if (!particles.length && t < 1) sampleShark();
  drawDrift(t, heroPin, L.radar.left, rTop, R, 1 - smooth(0, .38, t));
}

if (!isStatic) {
  let queued = false, idle = 0;
  const frame = () => { queued = false; update(); };
  const schedule = () => {
    if (!queued) { queued = true; requestAnimationFrame(frame); }
    root.classList.add("is-moving"); clearTimeout(idle); idle = setTimeout(() => root.classList.remove("is-moving"), 220);
  };
  const remeasure = () => { measure(); schedule(); };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", remeasure, { passive: true });
  new ResizeObserver(remeasure).observe(document.body);
  document.fonts && document.fonts.ready.then(remeasure);
  // first measurement after the first frame has painted, when layout is already clean (no forced reflow)
  requestAnimationFrame(() => setTimeout(() => { measure(); update(); }, 0));
  window.__motion = { update, measure };    /* used by tools/record.mjs */
}
keepPlaying();


/* ---------- 7 · network constellation: hover/focus, pin on click/tap --- */
(() => {
  const fig = $("[data-constellation]");
  if (!fig) return;
  const nodes = $$("[data-node]", fig);
  const hub = $("[data-hub]", fig);
  const live = $("[data-live]", fig);
  const roleEl = $("[data-hub-role]", fig), descEl = $("[data-hub-desc]", fig);
  const rRole = $("[data-readout-role]", fig), rDesc = $("[data-readout-desc]", fig);
  let pinned = null, hover = null;
  const paint = () => {
    const cur = hover !== null ? hover : pinned;
    nodes.forEach((b, i) => {
      b.closest(".node").classList.toggle("is-on", i === cur);
      b.closest(".node").classList.toggle("is-pinned", i === pinned);
      b.setAttribute("aria-pressed", String(i === pinned));
    });
    if (cur === null) {
      delete fig.dataset.active; fig.classList.remove("is-role");
      rRole.textContent = "Six roles, one shared record"; rDesc.textContent = "Choose a role to see what stays in the shared record for it.";
    } else {
      const b = nodes[cur];
      fig.dataset.active = String(cur); fig.classList.add("is-role");
      roleEl.textContent = rRole.textContent = b.dataset.role;
      descEl.textContent = rDesc.textContent = b.dataset.desc;
    }
  };
  nodes.forEach((b, i) => {
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hover = i; paint(); } });
    b.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hover = null; paint(); } });
    b.addEventListener("focus", () => { if (b.matches(":focus-visible")) { hover = i; paint(); } });
    b.addEventListener("blur", () => { hover = null; paint(); });
    b.addEventListener("click", () => {
      pinned = pinned === i ? null : i; hover = null; paint();
      live.textContent = pinned === null ? "Selection cleared. Shared deal room, one record." : b.dataset.role + ": " + b.dataset.desc;
    });
  });
  fig.addEventListener("pointerleave", () => { hover = null; paint(); });
  hub.addEventListener("click", () => { pinned = null; hover = null; paint(); live.textContent = "Selection cleared. Shared deal room, one record."; });
  fig.addEventListener("keydown", (e) => { if (e.key === "Escape") { pinned = null; hover = null; paint(); } });
})();
