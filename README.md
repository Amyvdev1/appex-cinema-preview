# APPEX AI · Cinema — final launch version

Live: https://amyvdev1.github.io/appex-cinema-preview/

Not indexed (`noindex` + robots.txt).

## Changes from v2
- Bigger shark in the hero: desktop base scale 1.12 rising to 1.30 at full pin, opacity .86, object-position 50% 44%;
  the particle hand-off uses the same scale, so particles still start on the shark's own pixels.
  Mobile zoom 2.35 with a softer mask.
- All "preview" labels, badges and disclaimer wording removed from the pages. The deal room keeps its realistic
  content without the "Sample" badge.
- More transitions across header, hero, every scene, pricing, FAQ, finale, footer and the account pages.
- Scene 4 network: interactive constellation (hover/focus previews a role, click/tap pins it, hub or Escape resets),
  layered telemetry ring, counter-rotating arcs, obsidian hub that shows the selected role's part of the record,
  mobile role cards with a live readout.

## Checks
node tools/serve.mjs 3132 .
node tools/check.mjs · node tools/claims.mjs · node tools/netshot.mjs · tools/lh.sh <url> final
