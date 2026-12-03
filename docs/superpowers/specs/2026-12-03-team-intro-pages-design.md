# Design: Team Member Intro Pages ("Meet Your Tech")

**Date:** 2026-12-03
**Status:** Approved 2026-12-03

## Intent and Why

Salmon HVAC sends a salesman or technician to a customer's home. Before they
arrive, the office (or an automation in the dispatch system) texts or emails the
customer a link introducing the person who is coming.

The point is trust and safety. A homeowner who knows the name, face, and
background of the person about to knock is a calmer, better-prepared customer.
It also reduces no-answer doors and "who are you?" friction on arrival.

**The texted link preview is the centerpiece.** iMessage, Android Messages, and
most email clients render a preview card from the page's Open Graph tags. Done
right, the customer sees the technician's face and name *in the message bubble*,
before tapping anything. Much of the trust benefit lands there, not on the page.

## Goals

- One stable, guessable URL per team member that an automation can build from a
  name with no lookup table.
- A rich link preview (face + name + role) in texts and email.
- A page that stands on its own: photo, name, role, background, what to expect,
  and a way to reach the office.
- Content sourced from one place so the roster is maintained once, not twice.
- Works today with placeholder avatars; improves automatically when real
  headshots land after the Christmas party.

## Non-Goals

- No appointment-specific data (date, arrival window, job number). The site is
  static HTML on Netlify with no backend, and the dispatch system owns that data.
  The link is an evergreen profile; the automation supplies appointment details in
  the surrounding message text.
- No sales or upsell content. The CTA is "call the office."
- No per-person contact details (direct cell, personal email). All routes go
  through (801) 397-0030.
- Not a replacement for the `/our-team/` grid, which stays as-is for now.

## Anti-Goals

Things that would make this a failure even if it shipped and worked:

- **A broken or generic link preview.** If the text bubble shows a logo or a bare
  URL instead of the person's face, the main benefit is gone.
- **A URL an automation can't construct.** If dispatch has to look up or
  hand-maintain a mapping, it won't get used.
- **Damaging the site's SEO.** 33 thin, near-duplicate pages is exactly the
  pattern that flagged 100+ pages in the last site audit.
- **A second roster to maintain.** If adding a tech means editing two places,
  they'll drift within a month.

## Constraints

- Static site, no backend. Everything is generated at build time.
- Must deploy only to site ID `a9896567-7739-4354-be13-b04aad4e384f`.
- `scripts/stage-public.mjs` publishes a **whitelist** of directories
  (`PUBLIC_DIRS`). A new top-level directory that isn't added there will build
  locally and silently never deploy.
- `scripts/build.mjs` rewrites partial regions across every `index.html` in the
  repo, so generated pages must use the same partial markers and must be
  generated before it runs.
- Existing headshots are **400x500 portrait** (Brian Butler is 1920x1280; Brigham
  is 320x400). None are the 1200x630 landscape that `summary_large_image`
  expects — see "OG cards" below.
- 18 of 33 team members currently have no photo at all.

## Approaches Considered

**A — 33 hand-authored HTML files.** Matches how every other page on the site is
written. Rejected: a template change means 33 hand edits, and the roster churns.

**B — One data module plus a generator script. CHOSEN.** Same effort as A for the
first build and far less for every change after. It is already the house pattern:
`scripts/generate-ac-repair-city-pages.mjs` does exactly this for the city pages,
and `scripts/generate-sitemap.mjs` already carries a `NOINDEX_PATHS` mechanism to
hook into.

**C — One page driven by a query string** (`/meet/?tech=luke-salmon`). One file to
maintain. Rejected: every link preview would show the same generic title and no
face, which defeats the entire purpose.

Chosen by the team in conversation: **B**.

## URL Scheme

```
https://salmonhvac.com/meet/<first>-<last>/
https://salmonhvac.com/meet/luke-salmon/
https://salmonhvac.com/meet/carlos-herrera/
```

Slug = full name, lowercased, non-alphanumerics collapsed to single hyphens.
All 33 current names produce unique slugs (verified — including the two Carloses,
two Tylers, two Brandons, and two Herreras).

**Call: `/meet/` rather than `/our-team/<slug>/`.** It is shorter to read aloud
and in a text message, and it says what the link is for. These pages are
`noindex`, so the SEO argument for nesting under `/our-team/` doesn't apply.

**This requires adding `"meet"` to `PUBLIC_DIRS` in `scripts/stage-public.mjs`.**
Without it the pages build locally and never reach production.

The generator must fail loudly on a duplicate slug rather than silently
overwriting a page — two people sharing a URL is a data-integrity bug that would
otherwise surface as one tech's page showing another's face.

## Data Model

New file: `data/team.mjs`, a single exported array. One entry per person:

| Field | Required | Notes |
|---|---|---|
| `slug` | yes | derived from name; stored explicitly so it can never drift |
| `name` | yes | |
| `role` | yes | e.g. "Service Technician" |
| `photo` | no | path under `/assets/images/`; `null` → initials avatar |
| `bio` | yes | seeded from the existing flip-card back text |
| `yearsExperience` | no | omitted from the page when absent |
| `certs` | no | array; section hidden when empty |
| `personal` | no | one human line (hometown, family, hobby) |
| `customerFacing` | yes | boolean; drives the "what to expect" wording |

Everything optional renders as an omitted section, never an empty heading or a
"TBD". The page must look finished on day one with only `name`, `role`, and
`bio` populated, because that is all 33 entries have right now.

Seed data comes from the 33 existing flip cards in `our-team/index.html`.
`yearsExperience`, `certs`, and `personal` start empty and get filled in as the
team supplies them.

## Page Template

Reusing existing site chrome (nav, footer, CTA partials) and `style.css`:

1. **Header card** — large headshot (or initials avatar, same component as the
   flip cards), name, role, Salmon HVAC logo and "Serving Northern Utah since
   1979".
2. **About** — the bio, plus years of experience and the personal line when present.
3. **Credentials** — certifications and licenses when present; otherwise the
   company-level line (licensed, insured, Daikin Comfort Pro Authorized).
4. **What to expect** — a short, shared block: arrives in a marked Salmon HVAC
   vehicle, will be in uniform, will walk you through findings before any work
   begins, upfront pricing. Wording varies slightly for sales vs. service roles
   via `customerFacing` / role.
5. **CTA** — "Questions before your appointment? Call (801) 397-0030", as a
   `tel:` link.

Mobile-first: most of these are opened on a phone, from a text, one-handed.

### Placeholder avatars

Reuse the existing `.flip-card-avatar` initials treatment from `/our-team/`.
No new placeholder art, and no "photo coming soon" text — the initials avatar
should read as a deliberate design, not a gap.

## Link Previews (the part that earns the feature)

Each page gets per-person `og:title`, `og:description`, `og:url`, and `og:image`.

**The image is the problem.** The headshots are 400x500 portrait;
`summary_large_image` wants 1200x630 landscape. Feeding a portrait image to it
gets center-cropped to a band across the subject's face, which looks worse than
no image.

**Call: generate a proper 1200x630 OG card per person** — headshot composited on
the brand background with the person's name, role, and the Salmon logo. This is
the single highest-value detail in the whole feature, since it is what the
customer actually sees in the message.

- New script `scripts/generate-team-og-cards.mjs` using `sharp`, already a
  devDependency.
- Output: `assets/images/og/meet-<slug>.jpg`, **committed to the repo**.
- **Run locally on demand, not in the Netlify build**, so production deploys
  never depend on `sharp` resolving on the build image.
- For people with no headshot, the card renders the initials avatar treatment on
  the brand background — still their name and role in the preview, still better
  than a bare logo.
- Re-run after the Christmas party headshots land.

`twitter:card` stays `summary_large_image`, which is correct once the image is
genuinely 1200x630.

## SEO Handling

- `<meta name="robots" content="noindex, follow">` on every `/meet/` page.
- Excluded from `sitemap.xml`. `generate-sitemap.mjs` currently holds
  `NOINDEX_PATHS` as a set of exact paths; it needs a prefix check so the whole
  `/meet/` tree is covered without listing 33 entries.
- Canonical URL still points at the page's own `/meet/<slug>/` URL.
- Revisit once bios carry real substance — these could reasonably be indexed
  later, but not while they're three generic sentences each.

## Build Integration

`generate-team-pages.mjs` goes **first** in the Netlify build command, before
`build.mjs`, so partial syncing and everything downstream sees the generated
pages:

```
node scripts/generate-team-pages.mjs && node scripts/build.mjs && ...
```

Generated pages are written into `/meet/` in the repo. Whether they are committed
or treated as build output is left to the builder; committing them matches how the
city pages were handled and keeps the deploy reproducible from a fresh clone
(which the autonomous blog agent does on every run).

## Left to the Builder

- Exact section markup and class names, following existing page conventions.
- Whether `data/team.mjs` lives at `data/` or alongside the other scripts.
- The precise OG card composition (crop, type scale, logo placement).
- Whether generated `/meet/` pages are committed or gitignored.
- Schema.org markup: `Person` within the existing `HVACBusiness` graph is the
  natural fit, but it is not load-bearing for a `noindex` page.

## Verification

- All 33 pages generate; slug collisions fail the build.
- A page with only name/role/bio renders with no empty sections.
- `/meet/luke-salmon/` survives a real Netlify deploy (i.e. `PUBLIC_DIRS` was
  actually updated) — this is the step most likely to be missed.
- OG tags validated in a real link preview, not just by reading the HTML.
- `sitemap.xml` contains no `/meet/` URLs.
- Existing `/our-team/` page is unchanged.
