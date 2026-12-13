/* ==========================================================================
   APPEX AI · Cinema · motion.js
   Scroll-driven motion with no dependencies. Every frame we read element
   positions once, then write a few CSS variables; CSS does the rest.
   Because the state is computed from scroll position (not from timers), the
   same scroll position always renders the same frame.

     data-scene   → --e (enter), --x (exit), --p (travel), --pin (if data-pin)
     data-reveal  → --r (eased reveal progress)
     data-split   → words wrapped for the mask reveal (.w > .wi, --i, --n)
     data-chars   → hero headline wrapped per character for the intro
     data-drift   → canvas where the shark dissolves into the radar
   ========================================================================== */
(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isStatic = root.classList.contains("is-static");

  /* ---------- small math helpers ------------------------------------------ */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------- interactions (work in every mode) -------------------------- */
  const objective = document.querySelector("#objective-input");
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
      chip.setAttribute("aria-pressed", "true");
      objective.value = chip.textContent.trim();
      objective.focus();
    });
  });
  document.querySelectorAll("form").forEach((f) => f.addEventListener("submit", (e) => e.preventDefault()));
  const video = document.querySelector(".hero__shark");
  // The shark loops forever, in every mode (reduced motion included). Nothing here pauses it.
  // If a browser pauses it (offscreen or background-tab autoplay policies), resume at once.
  const keepPlaying = () => { if (video.paused) video.play().catch(() => {}); };
  video.loop = true; video.muted = true;
  video.addEventListener("pause", keepPlaying);
  video.addEventListener("ended", keepPlaying);
  document.addEventListener("visibilitychange", keepPlaying);
  addEventListener("scroll", keepPlaying, { passive: true });
  keepPlaying();

  /* ---------- text splitting --------------------------------------------- */
  function wrapText(el, wrapWord) {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(" "); return; }
            const { node: w, count } = wrapWord(part, i); i += count; frag.append(w);
          });
          child.replaceWith(frag);
        } else walk(child);
      });
    };
    walk(el);
    el.style.setProperty("--n", i);
  }
  const wordMask = (word, i) => {
    const w = document.createElement("span"); w.className = "w";
    const wi = document.createElement("span"); wi.className = "wi"; wi.style.setProperty("--i", i); wi.textContent = word;
    w.append(wi); return { node: w, count: 1 };
  };
  const charRise = (word, i) => {
    const w = document.createElement("span"); w.className = "word";
    [...word].forEach((c, k) => { const s = document.createElement("span"); s.className = "ch"; s.style.setProperty("--i", i + k); s.textContent = c; w.append(s); });
    return { node: w, count: word.length };
  };
  if (!reduced) document.querySelectorAll("[data-chars]").forEach((el) => wrapText(el, charRise));
  if (isStatic) return;                      /* static mode: no scroll motion */
  document.querySelectorAll("[data-split]").forEach((el) => wrapText(el, wordMask));

  /* ---------- elements ----------------------------------------------------- */
  const scenes = [...document.querySelectorAll("[data-scene]")];
  const reveals = [...document.querySelectorAll("[data-reveal]")];
  const hero = document.querySelector(".hero");
  const radar = document.querySelector("[data-radar]");
  const canvas = document.querySelector("[data-drift]");
  const ctx = canvas.getContext("2d");

  /* ---------- the shark → radar particle hand-off ------------------------- */
  // Particles are sampled from the bright pixels of the shark video frame
  // at the moment the hand-off begins, so the cloud starts in the shark's
  // exact shape and position, then streams into the radar.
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
    // replicate object-fit (cover or contain) + object-position + the wrap's scale()
    const box = vw / vh, r = ratio, cs = getComputedStyle(video);
    const cover = cs.objectFit !== "contain";
    const wide = cover ? box > r : box < r;
    const dw = wide ? vw : vh * r, dh = wide ? vw / r : vh;
    const pos = cs.objectPosition.split(" ").map(parseFloat);
    const x = (vw - dw) * (pos[0] / 100) + p.u * dw, y = (vh - dh) * (pos[1] / 100) + p.v * dh;
    return [vw / 2 + (x - vw / 2) * scale, vh / 2 + (y - vh / 2) * scale];
  }

  function drawDrift(t, vw, vh, pin, radarRect, blips, sharkAlpha) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== vw * dpr || canvas.height !== vh * dpr) { canvas.width = vw * dpr; canvas.height = vh * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    if (t <= 0 || t >= 1 || !particles.length) return;
    const zoom = parseFloat(getComputedStyle(video.parentElement).getPropertyValue("--zoom")) || 1;
    const scale = (1.02 + pin * .16) * zoom;
    const cx = radarRect.left + radarRect.width / 2, cy = radarRect.top + radarRect.height / 2, R = radarRect.width;
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
      const u = clamp((t - p.delay) / .58), e = easeInOut(u);
      const [sx, sy] = sharkToViewport(p, vw, vh, scale);
      let ex, ey;
      if (p.toBlip && blips[p.blip]) { ex = blips[p.blip][0] + Math.cos(p.ang) * 3; ey = blips[p.blip][1] + Math.sin(p.ang) * 3; }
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

  /* ---------- the frame ---------------------------------------------------- */
  function update() {
    const vw = innerWidth, vh = innerHeight, sy = scrollY;
    // read
    const sceneRects = scenes.map((s) => s.getBoundingClientRect());
    const revealRects = reveals.map((r) => r.getBoundingClientRect());
    const radarRect = radar.getBoundingClientRect();
    // write
    root.style.setProperty("--sy", clamp(sy / 240).toFixed(3));
    scenes.forEach((s, i) => {
      const r = sceneRects[i];
      s.style.setProperty("--e", easeOut(clamp((vh - r.top) / (vh * .55))).toFixed(3));
      s.style.setProperty("--x", clamp((vh * .32 - r.bottom) / (vh * .32)).toFixed(3));
      s.style.setProperty("--p", clamp((vh - r.top) / (vh + r.height)).toFixed(3));
      if (s.hasAttribute("data-pin") && r.height > vh * 1.05) s.style.setProperty("--pin", clamp(-r.top / (r.height - vh)).toFixed(4));
    });
    reveals.forEach((el, i) => el.style.setProperty("--r", easeOut(clamp((vh * .92 - revealRects[i].top) / (vh * .42))).toFixed(3)));

    // hand-off: from 28% of the first screen until the radar is centred
    const start = vh * .28, end = radarRect.top + sy + radarRect.height / 2 - vh / 2;
    const t = clamp((sy - start) / Math.max(1, end - start));
    if (t <= 0) particles = [];             /* resample next time the hand-off starts */
    else if (!particles.length) sampleShark();
    const sharkAlpha = 1 - smooth(0, .38, t);
    const pin = parseFloat(hero.style.getPropertyValue("--pin")) || 0;
    const blips = t > 0 && t < 1 ? [...radar.querySelectorAll(".radar__blip, .radar__target")].map((b) => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }) : [];
    drawDrift(t, vw, vh, pin, radarRect, blips, sharkAlpha);
  }

  let queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; update(); }); }
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  update();
  window.__motion = { update };              /* used by tools/record.mjs */
})();
