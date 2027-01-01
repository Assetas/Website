---
paths:
  - "src/**/*.njk"
  - "src/**/*.html"
  - "src/_data/**"
---

# Voice and tone

For the site's copy: page text, headings, buttons, menus (`nav.json`), titles, descriptions, and alt text. Not for code comments, commit messages, or replies to the user.

Copy changes are their own task: don't reword existing copy while doing something else. Good examples: `index.njk`, `platform.njk`, `spcc.njk`, `about.njk`.

## Reader

Operations, maintenance, and EHS/compliance leads at oil and gas operators, municipalities and utilities, defense installations, and infrastructure owners. They know their regulations, so name the rule and skip the basics.

**Three teams, always in this order: operations, engineering, and compliance.** Use them wherever copy says who shares the record.

| Team | Includes |
|---|---|
| Operations | Field crews, maintenance, work orders |
| Engineering | Reliability, integrity, asset data, capital planning |
| Compliance | Environmental, health and safety, permits, reporting |

- Don't list field crews, maintenance, EHS, or finance beside them as a fourth team. Name one when the sentence is about that role's own work.
- Keep a sector's own departments (public works, command) and the exact roles in a guide. Keep "EHS" where buyers search for it, as in the `/pricing` title.

## Voice

**Brief comes first.** Visitors skim, so every block has to make sense at a glance: one point each, the fewest words that keep it true. Cut a sentence that repeats its heading, and leave the detail to the guides and the FAQ.

An operator who has been through an audit: confident, plain, specific, a little dry. Not a software marketer.

- **Neutral or positive.** Lead with what the reader gets. When a problem has to be named, state it as a gap to close or room to improve, without blame or alarm ("The gap to close is agreed limits.").
- **Name the real thing:** berm, wellhead, work order, PE stamp, 40 CFR 98 subpart W, NPDES, DoDI 4151.22. Never "solutions".
- **Short declarative sentences.** Most run 5 to 12 words; split one that passes 18. Fragments are fine ("One data model. Full audit trail.").
- **Say the point, not its opposite.** Marketing copy avoids "this, not that": "Every incident reported from the scene." replaced "The clock starts at the incident, not the paperwork." Keep a contrast that gives the reader a fact, as the guides do ("for OOOOb and state LDAR, not for Part 98").
- **"You" is the reader, "we" is Assetas.** The companies we serve are "clients"; "customers" are the clients' own.
- **Contractions** are normal (it's, don't, you've), except where a guide restates a rule.
- **AI is a tool that works on the record:** say what each model does and what data it reads.
- **Plain words, one operator to another.** Not the consultant's, the MBA's, or the software vendor's. Say compliance review, not defensibility audit; clean up or merge forms, not rationalize; no blame for old problems, not amnesty; configure, not wire up; daily and monthly reports, not a cascade or a horizon. Also skip governance, charter, workstream, stewardship, taxonomy, archetype, cadence, gate, KPI, and new acronyms for a team or a meeting. Keep trade and rule terms (MTBF, bad actor, MOC, remediation).
- **No exclamation marks or hype:** best-in-class, cutting-edge, revolutionary, unlock, empower, leverage, game-changer, seamless, streamline, elevate, easily.

**Themes.** Each page speaks to the ones it serves (the footer line names the three teams instead):
- operational excellence
- regulatory and environmental compliance
- a digital workforce: field crews working in Trek, Smart Forms, Tasks, and Workflows instead of paper
- one asset record that all the data belongs to

**House phrases.** Reuse these before inventing a slogan:
- one asset record; one data model; one registry
- capture once, report from the same record
- audit-ready by default
- offline, timestamped, geotagged field capture

## Proof

- **Never invent** customers, stats, quotes, certifications, or regulatory claims. Put a placeholder in the page and tell the user.
- **Back every claim** with a sourced number, a named regulation, or a named client.
- **An outcome stat** (a percentage, dollars, time saved) needs a `.stat-source` naming its client or document, or it stays off the page.
- **A `.stat` holds a figure.** A word (Trigger, XML) takes `.stat-word`.
- **Quote clients word for word,** shortened only with an ellipsis or [brackets].

## Patterns

Word counts are what the site runs today: the usual length, then the most to allow.

| Element | Words | Pattern |
|---|---|---|
| Headline run (every H1 and section head) | Statement 6, up to 10. Span 7, up to 12 | A bold sentence-case statement ending in a period, then a short follow-on in a softer `<span>` |
| H1, Home and Platform | Same | A plain statement of what the reader gets ("One registry for every asset."), then a span naming the records, work, or rules. Short statements alone also work, as on home ("Run your assets. Digitize your workforce. Ensure your compliance."). Never the old "Where X meets Y." |
| H1, Program | Same | Two parallel claims ("Every BMP inspected. <span>Every fix closed before the next storm.</span>") |
| H1, Resources | Same | The rule or topic, then its scope |
| Rule-tag strip head | 6, up to 10 | The statement alone ("Built on the permits your sites hold.") |
| FAQ head | Same as a run | Names who asks ("What security reviewers ask."), never "FAQ" |
| H3, card title | 1 to 5 | A sentence-case noun phrase, no period |
| Card text | 11, up to 16 | One sentence, or two short ones: what it does |
| FAQ answer | 17, up to 30 | The answer first, then the one fact that backs it. It has to fit the question as asked |
| Closing band | Heading 8, up to 12. Text 11, up to 15 | A "See …" sentence naming what the demo will show ("See a PHA from setup to sign-off."), then one sentence |
| Menu intro (`nav.json`) | | A sentence-case statement, no period, then one sentence |
| Button | 2 to 4 | Sentence case. Main: "Book a demo" → `/contact?topic=demo#contact`. Second: "See the platform" or a specific "See how it works". Technical pages may use "Talk to an engineer"; `/pricing` uses "Get a quote". Add a label only when none fits |
| Link | | Says where it goes ("Explore oil & gas"). A "Learn more" needs a `visually-hidden` suffix naming its target. Links to documents or other sites end with ↗ |
| Title | Under 60 characters | "<What it is> \| Assetas" in Title Case, naming the page's search query |
| Description | 120–160 characters | Names the record types or regulations; no call to action |
| Alt text | | What the image shows in its operational context, without "image of". Decorative images get `alt=""` |

## Mechanics

- American English, the Oxford comma, and numerals for stats.
- No em dashes: use a comma, colon, period, or parentheses. En dashes only in ranges.
- Straight apostrophes ('), curly quotation marks (“ ”).
- "&" in titles, nav labels, and headings; "and" in sentences, the sector's name included ("oil and gas operators"). Official names and quotes keep their own.
- Headings are never all caps.
- Write regulations and agencies the way they write themselves (EPA, PHMSA, SPCC, Title V, OOOOb, e-GGRT), with "subpart" lowercase in sentences. Don't expand acronyms the sector uses daily.
- Capitalize Assetas, Trek, and Platform page names as `nav.json` writes them (Smart Forms, Applied AI). Features inside a module stay lowercase (anomaly detection, audit trail, repair clock).
