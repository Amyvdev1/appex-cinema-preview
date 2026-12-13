# APPEX AI · Cinema v2 — homepage design preview

> Design preview, not production. Not indexed (`noindex` + robots.txt). Sample data only.
> Live preview: https://amyvdev1.github.io/appex-cinema-preview/

This is v1 Cinema (the approved full-screen particle shark, Iris serif with the lavender italic, the bottom glow, the radar with its red target, the six-node network, the finale), taken further on two fronts: **art direction** (it should not read as an AI template) and **performance** (measured, not assumed).

## 1 · De-AI audit of v1 (what read as a template)

1. **One reveal everywhere.** Every heading used the same word-mask rise plus the same light-beam sweep.
2. **One glow everywhere.** The same violet radial sat behind every section, so nothing was lit on purpose.
3. **Everything symmetric.** Each section was either centered or a 50/50 split, all in the same order.
4. **The stock SaaS stack.** Numbered steps, then four pricing cards, then an accordion FAQ.
5. **Generic chips.** Round pills with a glowing dot, the default chip of AI landing pages.
6. **Even rhythm.** Every section had the same padding and the same heading size, so the page had no beats.
7. **Too clean.** Perfect gradients with no grain, no lens and no real photography, so it looked rendered.
8. **Stock microcopy.** "Governed", "operational", "never invented certainty": abstract nouns where a person would say what happens.

## 2 · What changed, scene by scene

Each scene now has **one transition of its own**, so the page doesn't repeat a trick.

| Scene | Composition | Transition |
|---|---|---|
| 1 Hero | Kept as approved: the full-bleed looping shark, Iris serif, glow. New: one anamorphic streak on the glow horizon, a kicker set between hairlines, crafted suggestion chips (serif *Try*, roman numerals, squared corners), a cursor-reactive light in the objective box, a magnetic arrow | A veil lifts and the letters rise, gated on the serif loading (so the layout never shifts). On scroll the copy lifts into blur, the shark pushes in, and the particles hand off to the radar |
| 2 Quiet control | Editorial statement in 150 px type, its second line indented on the 12-column grid. The three principles start at column 4, deliberately off-axis | Split slide: the two lines arrive from opposite sides |
| 3 Scan | Copy on the left; a graded Miami waterfront still bleeds off the right edge behind the radar (letterboxed, masked into the dark) | Aperture and focus pull: the frame opens from a slit and the title sharpens from blur. The red target locks with a short streak |
| 4 Network | Mirrored (constellation left, copy right) over an outline italic "6" | Draw and wipe: the six lines draw out and the title is wiped on |
| 5 Interlude (new) | A 2.39:1 film still of the bayfront at night, with a one-line caption | The letterbox opens and the image drifts in a slow Ken Burns |
| 6 How a deal moves | Split screen: a vertical rail with four steps on the left, a timestamped deal room on the right | Pinned write-on: the steps fill with light and the room writes itself line by line |
| 7 Pricing | Ruled ledger table instead of four cards. APPEX AI is the single hero row. Tabular numerals; credit packs as a footnote | Ruled: hairlines draw across, then the rows settle |
| 8 Questions | Editorial Q&A spread (number, question, answer side by side), all open, no accordion | Quiet cut (opacity only) |
| 9 Finale | Bookend to scene 2: oversized two-line type with the second line indented. The manta glides through the dawn light | Dawn: the light rises and the lines rise in turn |

Texture: a fine grain tile (5 KB) and a lens vignette over the whole page, with no blend mode (a blend mode measured 3× more scroll jank). Imagery: APPEX's own Miami waterfront and bayfront stills plus the manta film, all graded navy/violet. No people.

Copy is shorter and concrete ("What is verified sits apart from what is only claimed", "Nothing is billed until we confirm your plan and terms with you"). It stays claim-safe: no AI calling, voice, avatars, auto-posting, live integrations, uptime or seat claims.

## 3 · Performance

- **Video.** The shark loop is AV1 (1.9 MB), with an H.264 fallback (2.2 MB, down from 6.1 MB in v1). The contrast/brightness grade is baked into the frames, so there's no CSS filter on a full-screen video. A responsive AVIF poster (13 KB mobile / 42 KB desktop) is the LCP image, preloaded with `fetchpriority=high`. `preload="metadata"`. The loop is attached by an inline script right after the element. On Save-Data only the poster loads. **Nothing ever pauses the shark**, and reduced motion included, it keeps looping.
- **Images.** AVIF with a WebP fallback, `srcset`/`sizes`, explicit width/height, lazy below the fold. The manta film loads only when you get within 800 px.
- **Fonts.** Fontshare CDN with preconnect. Only Gambetta 300 / 300 italic / 400 and General Sans 400 / 500, with `font-display: swap`; the two hero faces are preloaded. No font files in this repo (the Fontshare licence forbids redistribution).
- **CSS.** All of it (~37 KB, ~9 KB gzipped) is inlined at build time, so first paint needs zero extra requests. The readable sources stay in `css/`.
- **JS.** One ES module (`js/motion.js`, ~13 KB): layout is measured once and cached, each scroll frame is pure math in one requestAnimationFrame, only changed CSS variables are written, listeners are passive, and `will-change` is applied only while scrolling. The particle canvas draws only while the hand-off is on screen.
- **Layout.** The hero intro waits for the serif, so the swap never moves anything (CLS 0).

## 4 · Click-through preview flows (static, no real auth, no payments)

| Page | Reached from | Leads to |
|---|---|---|
| `setup.html` · Create your account | Hero objective submit (`?objective=`), every "Request access", tier buttons (`?plan=scout\|hunter\|appex\|predator`) | Continue with Google / phone number / GitHub / email → `verify.html` |
| `verify.html` · Check your email | setup | `received.html` |
| `received.html` · Request received, founding partner review | verify | Homepage, sign in |
| `signin.html` · Return to the operation | Header and footer "Sign in" | `forgot.html` |
| `forgot.html` · Recover access safely | sign in | `reset.html` |
| `reset.html` · Set a new password | forgot | sign in |

- **Objective and plan travel together.** `js/pages.js` carries `?objective=` and `?plan=` from page to page, and writes them only with `.value` / `.textContent`, never as HTML. The hero's old hint line now lives on the setup page, next to the editable objective.
- **Pricing tiers light up.** Hovering, focusing or clicking a tier gives it the hero's bottom glow and a border light, and the other tiers step back. A click keeps the tier selected (`aria-pressed`). This is CSS `:has()` plus three lines of JS, and it is still under reduced motion.
- **Page changes are animated.** Pages fade with cross-document View Transitions (CSS only, switched off under reduced motion).
- **Shared styles.** The pages share `tokens.css` and `base.css` with the homepage, plus `css/pages.css`.
- **Labels and claims.** Everything is labeled as a preview, with no people images and no payment or seat language.

## 5 · Structure

```
index.html          markup, one commented block per scene (built: CSS inlined)
css/fonts.css       Fontshare CDN @font-face (remote URLs only)
css/tokens.css      color, type, grid, motion tokens
css/base.css        reset, type, buttons, film layer
css/sections.css    one block per scene, each naming its transition
css/pages.css       setup / sign-in / recovery / verify / received screens
js/motion.js        scroll motion, particle hand-off, interactions
js/pages.js         preview flow: carries objective + plan, safe text only
*.html              index + six preview pages
media/v2/           graded posters, stills, loops (AVIF/WebP/AV1/H.264)
```

The CSS variables are `--e` (enter), `--x` (exit), `--p` (travel), `--pin` (pinned progress) and `--r` (reveal). Each one defaults to its finished value, so the page is complete without JS and under `prefers-reduced-motion` (where the shark keeps looping).
