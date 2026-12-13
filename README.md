# APPEX AI · Cinema homepage prototype

> **Design preview, not production.** Not indexed (`noindex, nofollow` + `robots.txt`). Static, dependency-free.
> Live: https://amyvdev1.github.io/appex-cinema-preview/
>
> - The shark video loops forever (never paused or faded, reduced motion included). `media/appex-shark-swim-loop.mp4` is the stage9 swim clip played forward then in reverse, so the loop point has no jump.
> - Fonts (Gambetta, General Sans) load from Fontshare's CDN. Their ITF Free Font License allows hosted use on your own site but forbids redistributing the font files (including in public repositories), so they are intentionally not committed.
> - `tools/` and `fonts/` mentioned below exist only in the local working copy and are not in this repo.


A static, dependency-free prototype for porting into `apps/web` (Next.js). It is dark throughout and
scroll-driven. The shark is the protagonist. From Smoked Iris it keeps only the serif headline (Gambetta,
lavender italic) and the bottom illumination.

## Files

```
index.html           semantic markup, one <section data-scene> per scene, in page order
css/tokens.css       colors, type, spacing, radius, motion tokens (the only place hex values live)
css/base.css         reset, type, buttons, motion primitives (.rise, .split, .beam), static mode
css/sections.css     one commented block per scene: header, hero, strip, scan, bloom, network,
                     how, pricing, faq, finale, footer, then static mode and responsive rules
js/motion.js         ~200 lines: text splitting, scroll-progress helper, shark→radar particle canvas
media/               appex-shark-swim-loop.mp4 (stage9 shark clip, forward + reverse loop), poster, logo
fonts/               local Fontshare files (Gambetta display, General Sans UI)
tools/render.mjs     screenshots (fold in motion mode; full pages in ?static mode)
tools/record.mjs     frame-by-frame film: scroll → seek video → motion.update() → pin CSS clocks → shot
tools/rm-check.mjs   reduced-motion check
```

## How motion works (one idea)

`motion.js` reads element rectangles once per animation frame and writes CSS variables. All visual
change is CSS `calc()` over those variables. The state depends only on the scroll position, so it is
deterministic and frame-renderable.

| attribute | variables written | meaning |
|---|---|---|
| `data-scene` | `--e` `--x` `--p` | enter 0→1, exit 0→1 (fade-through-black), travel 0→1 (parallax, target lock) |
| `data-pin` | `--pin` | progress while a 200vh/300vh scene holds a sticky 100vh stage |
| `data-reveal` | `--r` | eased reveal of one element (0 at 92% of the viewport, 1 forty percent later) |
| `data-split` | wraps words as `.w > .wi` with `--i`, `--n` | word-mask reveal staggered from `--r` |
| `data-chars` | wraps characters as `.ch` with `--i` | hero headline intro (CSS keyframes, on load) |
| `data-drift` | canvas | shark dissolves into particles that land on the radar |

Inline `style="--i:n"` / `--x/--y` attributes are data, not styling. In React, pass them as `style={{'--i': n}}`.
Every variable defaults to its finished value. With `prefers-reduced-motion`, without JS, or with `?static`,
`<html class="is-static">` removes the pins and the canvas and pauses the video, and the page renders complete.

## Porting map (Next.js)

- `tokens.css` → `globals.css :root` or a Tailwind theme extension.
- `base.css` and `sections.css` → a CSS module per component (`Hero.module.css`, etc.). The block comments mark the cut lines.
- `motion.js` → one `useScrollScenes()` hook in a client `<MotionProvider>`. Keep the split helpers as
  small components (`<SplitWords>`, `<SplitChars>`). `drawDrift` → `<SharkDrift>` client component.
- Sections → `SiteHeader`, `HeroCommand` (keep stage9 `HeroMedia`'s desktop/reduced-motion video gating),
  `QuietControl`, `ApexScan` (wire the existing submit/report logic into this markup), `TransactionNetwork`,
  `DealRail`, `Pricing`, `Faq`, `Finale`, `SiteFooter`.
- Copy lives inline here. Move it into the i18n copy files (EN/ES/PT) when porting.

## Scenes and transitions

1. **Hero (pinned):** the shark fades up from black. The headline letters rise out of blur one at a time, then the
   objective box and chips follow. On scroll, the copy lifts, blurs and fades, the shark pushes in, the bottom
   illumination swells and the stage darkens.
2. **Hand-off:** the shark video fades into a particle cloud sampled from the shark's own pixels. The particles
   stream on curved paths into the radar and land on its rings and blips.
3. **Quiet control:** word-mask title with a light beam. Three hairlines draw left to right and the copy rises after them.
4. **Scan:** the rings expand in sequence and the axes draw. The sweep lights each blip as it passes, the red
   target locks at mid-scene with a converging reticle, and the radar drifts in parallax.
5. **Bloom divider:** a hairline grows from the centre with a violet flash.
6. **Network:** the orbit traces itself, six lines draw from the hub one by one, the nodes ignite with halos and the hub blooms.
7. **How (pinned):** one line of light travels the rail. The stations ignite in turn and each writes its line into the ledger.
8. **Pricing:** plans cascade upward. The recommended plan has a rim light and a violet halo.
9. **FAQ:** rows cascade in.
10. **Finale:** violet dawn light rises from below with drifting dust and a word-by-word title.
11. **Footer:** the wordmark tightens its tracking as it reveals, lit from below.
Every scene fades through black on exit, and the header gains a smoked bar after 240px.
