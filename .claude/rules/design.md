---
paths:
  - "src/**/*.njk"
  - "src/**/*.html"
  - "src/static/css/**"
  - "src/static/js/**"
---

# Design rules

`/design-system` shows the colors, type, and components. `static/css/tokens.css` holds every value, with its contrast.

## Page systems

A new page takes the system of its menu group. Start from the model page.

| System | Pages | Model | Hero |
|---|---|---|---|
| Home | home, `/industry` and its four pages, `/pricing`, `/contact`, `/about`, `/careers`, and the `*-case-study` pages | home | Navy: `.hero--engine` on home, `.hero--navy` on `/industry`, its pages, and `/pricing`. White `.hero--light` on the rest |
| Program | `/programs` and its menu | `/ldar` | `.hero--poster.hero--product`: a photo under a navy scrim. Nine open on a half photo, half drawing: behind the copy under a blue gradient (`.hero--digitized`), or framed beside it on `/moc`, `/pha`, and `/pipeline-integrity`. `/ghg` washes its photo blue; `/industrial-hygiene` is light gray (`.hero--sign`) |
| Platform | `/platform` and its menu | `/assets` | White `.hero--light` with a real screen or a drawing, plus a per-page variant. Dark `.hero--night` on `/telemetry`, `/emissions`, and `/trek`; navy `.hero--data` on `/reporting` |
| Resources | `/resources` and its menu, the two rule maps included | `/reliability-engineering` | White `.hero--light.hero--resource` with the drawn cover of the guide's PDF (`partials/doc-cover.njk`). `/resources` is navy: `.hero--shelf`, a mosaic of art tiles |

In all four:
- `pageClass: page--spacious`. White sections, with at most one light gray band. A page past about 12 phone screens adds `page--compact`, which shortens it on phones only: card stacks swipe sideways with small arrows above them, maps and figures close up, and long tables open with a button.
- Every hero H1 and section head is a `.headline-run` (`voice.md`, Patterns), with no eyebrow or separate lead (`/careers` has one line on what we build, for readers new to us). Heroes share one type size (home is larger and lighter, `--text-run-home`, and filled with `--fill-headline`) and have no call-to-action button.
- Tags, chips, status labels, and buttons are rounded rectangles (`--radius-sm`), never pills. `--radius-round` is for round icon buttons and thin bars.
- The page ends with `partials/cta-band.njk` and its own `cta.heading` and `cta.text`, except `/contact` (its form), `/about` (its game), and `/careers` (its note).

**Every Resources guide has the same order:** `resource-get.njk` (download panel, disclaimer), `resource-brief.njk` (in brief, research, one idea to try), the guide's own sections, `resource-work.njk` (four steps, a five-record check, where Assetas fits), then a "What … ask." FAQ. The shared parts read the page's `article` front matter. Each guide needs a tile scene in `tools/library-art.mjs`.

Outside the menus: `/privacy` and `/terms` take the white hero and no closing band. `/contact-thanks` takes the layout of `/contact`, with no closing band. The case studies are linked from the client stories. `/design-system` is noindex.

## Components

- **Shared styles:** change a component in `main.css`, never per page. Take every color, font, size, and spacing value from `tokens.css`; if the scale lacks a value, add a token.
- **Color:** white pages, navy header, dark bands and footer, steel blue closing band (on home and `/assets`, `cta.tint` fades it into the footer and sets its heading like the home headline). Amber is the action color on navy and blue, never text on white. Small blue text uses `--color-accent-text`.
- **Amber:** under 5% of a page, always solid, placed where the eye should go: the demo button, the ticks, and the arrows on single tiles (`/compliance`, `/industry`, `/resources`). The round arrows in a card rail are light gray (`--color-mist`) with a navy arrow, and brand blue on hover. Never a light amber fill behind a block: it reads too bright.
- **The block to remember:** one per page at most, light gray (`--color-panel`) with the hairline: `.tint-panel` on a list, or a tinted card. On a gray band it is white.
- **Borders:** every card, panel, and frame has the same 1px `--color-border` hairline. `--color-divider` is for rows inside a card or table. Cards and buttons are flat: shadows are only for the menu, the scrolled header, the cookie prompt, the phone's floating demo button, photo prints, device cut-outs, and popups (`--shadow-pop`).
- **Buttons:** one `.button`: a `--radius-sm` rectangle with a 1.5px line. Blue on white, amber on navy and blue, `--outline` for the second choice.
- **Spacing:** cards take `--space-card` padding. Body text is set at `--leading-text`, and nothing is smaller than 12px. That counts the text in a drawing as it shows on a phone, where an SVG shrinks: enlarge its labels in a phone media query, or drop the lesser ones.
- **Font:** Inter only, self-hosted.
- **Type in drawn cards:** 16px for the title, `--text-mock` (14px) for everything else.
- **Section heads:** always left, never centered or split into two columns. `main.css` sets their width. `.section-head--wide` is for a long run that would wrap into a tall block.
- **Icons:** `img/icons/*.svg` share the menu icons' drawing: a 24-unit grid, a 1.5 stroke, round ends. Draw a new one the same way, and show it as a mask (`.rail-card-glyph` with `--icon`), filled by the spectrum gradients that step along a row. Only art cards use an `<img>`.
- **Links:** a link that closes a card, run, or section is a `.text-action` chevron on its own line. `.text-link` is for words inside a sentence.

Build a page from these shared styles before you draw anything new. Each looks the same on every page:

| Style | Use it for | Class |
|---|---|---|
| Card rail | Four or more topics, roles, or modules | `.rail--cases.rail--uses.rail--plain` with `.rail-card--plain`: the head left and the arrows right on one row (`.rail-cases-head`), icon top left, name and line at the foot. A card whose topic has a page links to it with the round arrow (`.rail-card-go`) |
| Art cards | The platform rails on home and `/assets` | The same rail, with `.rail-card` on a drawn background and the page's white menu icon. `/assets` shows every page but its own; home shows a chosen set in its own order. Neighbors never share a background |
| Amber tick on a hairline | Two to six short points | `.feature-runs`, with `--icons` when each point has one, or `--stack` beside a picture |
| Spectrum stat | Client results, deadlines, limits | `.stat-row--spectrum` |
| Spectrum words | Stages or formats | `.stat-row--spectrum.stat-row--formats` |
| Stacking cards | A process in order | `.approach` with a photo lead and a picture per step: a drawing or screen in `.approach-art`, a photo in `.shot-slot`. `.faq-split` with `.faq-stack` for steps in words |
| Bento | Capabilities that each have something to show | `.bento`, `.top-cards` |
| Drawn card | One form, record, or status that has no real screen yet. Sample data only, about six lines at most | The `shot` macro in `partials/shot.njk`, with its content in `_data/shots.json` |
| Popup | The one thing a dense screen or long animation means: a task created, a message sent, a limit reached. One to three, played once over the softened screen | The `pops` macro in `partials/pop.njk`, with its content in `_data/popCards.json`, inside a `.pop-stage`. A real app screen always stays behind its popup: never swap it for a drawing or an empty frame. Its facts come from that screen |
| Network map | Systems, teams, or records around one hub, when what crosses each line matters: the hub as a navy rack, up to six white boxes wired to it, each line labeled. On `/data-integration` and the four industry pages. One per page | The `netmap` macro in `partials/netmap.njk`, which documents its options and holds each system's logo or icon |
| Client story | A client quote with that client's figures, or figures that each name their own client | `.story` with `.story-quote` and `.stat-row--stack.stat-row--spectrum` |
| Statement panel | One claim that leads to a guide or another page | `.statement-panel`, light gray, never amber (`--navy` on home only, in the hero's dark blue): buttons to a guide or a download, chevron links to a page |
| FAQ | Every FAQ outside the Resources guides | `.faq-split` with the `.faq` accordion, under its head |

## Motion

- Card rails move only when the visitor moves them. A carousel that shows one story or screen at a time may step on by itself (`data-rail-auto`).
- `data-play-once` plays an element when it scrolls into view.
- `data-loop` adds a pause button. Use it on any motion longer than 5 s (WCAG 2.2.2), and never hide the button while something moves.
- Without JS or with reduced motion, everything shows finished and still.
- **Cursor gravity** is on five pages, in a different style on each: orbits on `/contact` (`beacon.js`), a dotted check on `/contact-thanks` and a dotted drop on `/water-mission-case-study` (`gravity.js`), needles on the 404 page (`needles.js`), and a bending grid in the closing band of `/pricing` (`bend.js`). Keep it rare: never on a page with a photo or an app screen in the same block, or with a second moving hero.

## Images and video

- **Photo names and metadata:** a photo is named for its folder and a number (`img/spcc/spcc-photo-02.webp`), never for a place, person, client, or event. Published images carry no metadata: `import-media.mjs` and `og-images.mjs` remove it, and `node tools/strip-metadata.mjs` cleans any image added another way.
- **Phone images:** a raster image shown well below its width on phones gets copies at 800w (and 1200w when the original is 1500w or wider), made from the original with sharp at quality 80, and a `srcset` with `sizes` set to how wide it really shows: `(max-width: 47.99rem) <phone width>, <desktop px>`.
- **Digitized pictures:** `img/digitized/` holds photos that turn into a yellow line drawing halfway across, photo on the left. Make one with `node tools/digitize.mjs`, whose header documents the settings in `tools/digitize.json`. Use each picture on one page only.
- **Videos:** `<video autoplay muted loop playsinline controls poster="…" width="1280" height="720">`, alone in a `<div class="media media--video">`, which sets the size. Keep `controls`, and never use `preload="none"`. The `/ai` Assistant cards and home's film have their own frames. A client's own YouTube video plays through `youtube.js`: a `.video-cover` that loads YouTube only when pressed.
- **Snippets:** hero mock-ups full of sample data carry `data-nosnippet`, so search results never quote them. Wrap SVG art in a `.nosnippet` div.
