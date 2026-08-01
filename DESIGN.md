# Design Spec — «دولة الإسلام في الأندلس» Interactive Timeline

**Orchestrator/Reviewer:** Fable · **Executor:** Opus
**Sole source:** محمد عبد الله عنان، «دولة الإسلام في الأندلس» — https://shamela.ws/book/1009

## Goal
A visually stunning, fully interactive, single-page static website that tells the story of
Islamic rule in Spain (al-Andalus, 711–1492, plus the Morisco epilogue to 1614) as narrated
by Enan's book: the timeline of eras, the succession/relations between dynasties, and maps
of the shifting territory.

## Hard requirements
1. **Static, self-contained site** in this folder. No build step, no external JS libraries.
   Plain HTML + CSS + vanilla JS + inline SVG. Google Fonts `<link>` allowed (with robust
   local fallbacks — the site must look fine without them).
2. **Arabic only** — the entire site is Arabic, `dir="rtl"` `lang="ar"` throughout. No
   language toggle, no English UI text. Dates shown in both هجري and ميلادي. Content
   strings are plain Arabic strings in `js/data.js`.
3. **Every event/era cites the book**: a citation chip linking to a deep page URL
   `https://shamela.ws/book/1009/{n}` (from `research/citations.json`). No other sources.
4. **Sections** (single scrolling page, sticky nav):
   - **Hero** — title, subtitle, source attribution, era quick-nav pills.
   - **Timeline** — horizontal, scrollable/draggable band from 700 to 1620 with colored
     era bands and event markers; clicking an event opens a rich detail card (title,
     dates AH+CE, description, citation link). Era selection filters/highlights.
   - **Rulers chart** — Gantt-style reign bars grouped by dynasty (Governors, Umayyad
     emirs, Caliphs, Amirids, major Taifa houses, Almoravids, Almohads, Nasrids) on a
     shared year axis; hover/tap shows details.
   - **Map** — inline SVG of the Iberian Peninsula (recognizable outline, incl. a sliver
     of North Africa & southern France for Narbonne/Poitiers context). An era scrubber
     (711 · 732 · 1000 · 1080 · 1150 · 1212 · 1300 · 1492) morphs the Muslim/Christian
     territorial shading with smooth transitions; city + battle markers per era.
   - **Relations diagram** — SVG flow showing how power passed and interacted:
     Umayyads of Damascus → Abd al-Rahman I's flight → Emirate → Caliphate → Amirid
     hijacking → Fitna → Taifas → (invited) Almoravids → (overthrown by) Almohads →
     collapse after Las Navas → Nasrid Granada (Castilian vassalage) → 1492 → Moriscos.
     Include the Christian kingdoms track (Asturias→León→Castile, Navarre, Aragon,
     Portugal) with pressure/interaction edges (tribute/parias, alliances, conquests).
   - **Sources** — the book, its parts/eras, author bio line, links into shamela.ws.
5. **Era model** (8 eras, used consistently for colors, bands, map states):
   conquest (711–756) · emirate (756–929) · caliphate (929–1009, incl. Amirids) ·
   fitna (1009–1031) · taifas (1031–1090) · almoravids (1090–1147) ·
   almohads (1147–1238) · granada (1238–1492) · epilogue moriscos (1492–1614).
6. **Historical accuracy** — dates and names must match the standard record as presented
   in Enan's book. Give both CE and AH for major events.

## Visual direction — "Andalusi manuscript meets modern data-viz"
- Palette: deep midnight-teal background (#0e2a2f range) with ivory/parchment content
  panels; emerald `#0f766e`, gold `#c8a24b`, terracotta `#b0532e` accents; each era gets
  its own hue family (document in CSS custom props).
- Motifs: subtle 8-point star / arabesque SVG pattern backgrounds, horseshoe-arch section
  headers, thin gold rules. No stock images; everything drawn as SVG/CSS.
- Type: Amiri (Google Fonts) for display/headings with Noto Naskh Arabic fallback; a
  clean Arabic-capable sans stack for UI labels. All numerals and axis labels Arabic.
- Dark, atmospheric hero; parchment-light content sections; consistent era color legend.
- Micro-interactions: hover lift on cards, animated map transitions, smooth scrolling,
  era pill states. Everything keyboard-accessible (tab focus, aria labels).
- Responsive: fine on 1440px desktop and 390px mobile (timeline collapses to vertical
  list on small screens; map scales; nav collapses).

## Files
```
andalus-timeline/
  index.html
  css/style.css
  js/data.js        # all bilingual content + citations
  js/map-data.js    # SVG paths: peninsula outline, era territory shapes, cities
  js/app.js         # rendering + interactions (no framework)
  research/citations.json  # harvested book citations (provided)
  README.md         # attribution + how to open
```

## Review gates (Fable)
1. Historical data audit (dates, names, citations resolve to plausible pages).
2. Visual audit via headless-Chromium screenshots (desktop + mobile, multiple states).
3. Interaction audit: era selection syncs timeline+map, RTL layout holds at all
   viewports, event cards open/close.
