# Team Intro Pages ("Meet Your Tech") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate a stable, shareable intro page per Salmon HVAC team member at `https://salmonhvac.com/meet/<first>-<last>/`, with a rich link preview, from a single roster data module.

**Architecture:** One data module (`data/team.mjs`) is the roster's source of truth. `scripts/generate-team-pages.mjs` renders it into `/meet/<slug>/index.html` using the site's existing partial-region markers, and runs first in the Netlify build chain. `scripts/generate-team-og-cards.mjs` composites 1200x630 preview images with `sharp`, run locally on demand and committed. Page-specific styles live in a new unminified `assets/css/meet.css`, matching the `usability.css` convention.

**Tech Stack:** Node 25 ESM, `node:test` + `node:assert` (zero new dependencies), `sharp` (existing devDependency), static HTML/CSS, Netlify.

**Spec:** `docs/superpowers/specs/2026-12-03-team-intro-pages-design.md`

## Global Constraints

- Deploy target is site ID `a9896567-7739-4354-be13-b04aad4e384f` only. Never run `netlify deploy --prod` without it.
- Every `/meet/` page carries `<meta name="robots" content="noindex, follow">`.
- No `/meet/` URL may appear in `sitemap.xml`.
- No per-person contact details. The only phone number on the page is `(801) 397-0030` as a `tel:+18013970030` link.
- `<title>` must be <= 60 characters including any ` | Salmon HVAC` suffix (project CLAUDE.md rule).
- Pages use the existing partial region markers verbatim: `<!-- PARTIAL:nav:start -->` / `<!-- PARTIAL:nav:end -->`, same for `cta` and `footer`.
- Optional data fields render as omitted sections — never an empty heading, never "TBD".
- Run tests with `node --test tests/`.

## Review Focus

Input classes the spec implies but that no feature task naturally exercises. Each has its test pinned to the task that owns the code.

1. **Duplicate slugs** — two people resolving to one URL silently overwrites a page, showing one tech's face under another's name. Must fail the build. (Task 1)
2. **Names with punctuation or non-ASCII** — "D'Angelo", "Juan Herrera-Lopez", accented characters must produce a clean, single-hyphen, URL-safe slug rather than an encoded or double-hyphened one. (Task 1)
3. **A member with only name/role/bio** — the day-one state of 18 of 33 people. Must render with no empty sections and no broken image element. (Task 2)
4. **HTML-special characters in bio or role text** — an unescaped `&` or `<` in data breaks the page and the OG tags. Must be escaped in both HTML body and meta attribute contexts. (Task 2)
5. **A member whose `photo` path does not exist on disk** — a typo'd filename must fail the generator loudly rather than ship a broken headshot to a customer. (Task 2)

---

## File Structure

| File | Responsibility |
|---|---|
| `data/team.mjs` | The roster. Exported array of member objects + no logic. |
| `scripts/lib/team-slug.mjs` | `slugify()` and `assertUniqueSlugs()`. Pure, testable. |
| `scripts/generate-team-pages.mjs` | Renders roster -> `/meet/<slug>/index.html`. |
| `scripts/generate-team-og-cards.mjs` | Composites 1200x630 preview images. Run on demand. |
| `assets/css/meet.css` | Styles for the profile page only. |
| `tests/team-slug.test.mjs` | Slug + collision tests. |
| `tests/generate-team-pages.test.mjs` | Rendering tests. |
| `scripts/stage-public.mjs` | Modify: add `"meet"` to `PUBLIC_DIRS`. |
| `scripts/generate-sitemap.mjs` | Modify: prefix-based noindex exclusion. |
| `netlify.toml` | Modify: add generator to the head of the build command. |

---

### Task 1: Slug utility

**Files:**
- Create: `scripts/lib/team-slug.mjs`
- Test: `tests/team-slug.test.mjs`

**Interfaces:**
- Produces: `slugify(name: string) -> string`; `assertUniqueSlugs(members: {name: string, slug: string}[]) -> void` (throws `Error` naming both colliding members).

- [ ] **Step 1: Write the failing tests**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { slugify, assertUniqueSlugs } from "../scripts/lib/team-slug.mjs";

test("lowercases and hyphenates a plain name", () => {
  assert.equal(slugify("Luke Salmon"), "luke-salmon");
});

test("strips apostrophes rather than encoding them", () => {
  assert.equal(slugify("D'Angelo Smith"), "dangelo-smith");
});

test("collapses runs of separators into one hyphen", () => {
  assert.equal(slugify("Juan  Herrera-Lopez"), "juan-herrera-lopez");
});

test("folds accented characters to ASCII", () => {
  assert.equal(slugify("José Núñez"), "jose-nunez");
});

test("trims leading and trailing hyphens", () => {
  assert.equal(slugify("  Nate Stewart  "), "nate-stewart");
});

test("assertUniqueSlugs passes for distinct slugs", () => {
  assert.doesNotThrow(() => assertUniqueSlugs([
    { name: "Carlos Bours", slug: "carlos-bours" },
    { name: "Carlos Herrera", slug: "carlos-herrera" },
  ]));
});

test("assertUniqueSlugs throws naming both colliding members", () => {
  assert.throws(
    () => assertUniqueSlugs([
      { name: "Tyler Williams", slug: "tyler-w" },
      { name: "Tyler Watts", slug: "tyler-w" },
    ]),
    /tyler-w.*Tyler Williams.*Tyler Watts|Tyler Williams.*Tyler Watts/s
  );
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/team-slug.test.mjs`
Expected: FAIL — cannot find module `scripts/lib/team-slug.mjs`

- [ ] **Step 3: Implement `slugify(name)` and `assertUniqueSlugs(members)` in `scripts/lib/team-slug.mjs`**

Normalize with `String.prototype.normalize("NFD")` and strip combining marks before lowercasing, so accent folding does not depend on a lookup table.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/team-slug.test.mjs`
Expected: PASS, 7 tests

- [ ] **Step 5: Commit**

```bash
git add scripts/lib/team-slug.mjs tests/team-slug.test.mjs
git commit -m "feat: add team slug utility with collision detection"
```

---

### Task 2: Roster data module

**Files:**
- Create: `data/team.mjs`
- Read for source data: `our-team/index.html:487-990`

**Interfaces:**
- Produces: `export const team` — array of
  `{ slug: string, name: string, role: string, photo: string|null, bio: string, yearsExperience: number|null, certs: string[], personal: string|null, customerFacing: boolean }`

- [ ] **Step 1: Transcribe all 33 members from the existing flip cards**

Source of truth for `name`, `role` (the `.flip-title` text), `photo` (the `<img src>`, or `null` where the card uses a `.flip-card-avatar`), and `bio` (the `.flip-card-back` paragraph). Decode HTML entities to plain text (`&amp;` -> `&`) — the data module holds text, and escaping happens at render.

Set `yearsExperience: null`, `certs: []`, `personal: null` for every member; these get filled in as the team supplies them. Set `customerFacing: true` for all roles except `Controller`.

Roster (33): Luke Salmon, Nick Salmon, Wade Marriott, Brandon Barnes, Carlos Bours, Sal Coria, Kyle Burkhardt, Brandon Collings, Brian Butler, Alicia Hansen, Shealee Bennett, Tyler Williams, Jarom Tasker, Brigham Burningham, Logan Bailey, Lex Hoskins, Colton Shupe, Adam Rutledge, Abe Salmon, Marty Martin, Darwin Campos, Brice Brown, James Owen, Nate Stewart, Tyler Karsaba, Issac Jeminz, Carlos Herrera, Juan Herrera, Christian Micromic, Robert Hemenez, Recardo Camacho, Trevor Small, Carisa Miller.

- [ ] **Step 2: Verify the data module loads and is complete**

Run: `node -e 'import("./data/team.mjs").then(m => { console.log(m.team.length); console.log(m.team.filter(x => x.photo).length); })'`
Expected: `33` then `15`

- [ ] **Step 3: Commit**

```bash
git add data/team.mjs
git commit -m "feat: add team roster data module"
```

---

### Task 3: Page generator

**Files:**
- Create: `scripts/generate-team-pages.mjs`
- Test: `tests/generate-team-pages.test.mjs`

**Interfaces:**
- Consumes: `slugify`, `assertUniqueSlugs` from Task 1; `team` from Task 2.
- Produces: `renderMemberPage(member) -> string` (exported for tests); writing to disk happens in a `main()` guarded by an `import.meta.main`-style check so tests can import without side effects.

- [ ] **Step 1: Write the failing tests**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderMemberPage } from "../scripts/generate-team-pages.mjs";

const minimal = {
  slug: "marty-martin", name: "Marty Martin", role: "Service Technician",
  photo: null, bio: "Marty keeps systems running.",
  yearsExperience: null, certs: [], personal: null, customerFacing: true,
};

test("renders name, role and bio", () => {
  const html = renderMemberPage(minimal);
  assert.match(html, /Marty Martin/);
  assert.match(html, /Service Technician/);
  assert.match(html, /Marty keeps systems running\./);
});

test("uses the initials avatar when there is no photo", () => {
  const html = renderMemberPage(minimal);
  assert.match(html, /flip-card-avatar[^>]*>MM</);
  assert.doesNotMatch(html, /<img[^>]*team-marty/);
});

test("omits optional sections entirely when data is absent", () => {
  const html = renderMemberPage(minimal);
  assert.doesNotMatch(html, /Certifications/);
  assert.doesNotMatch(html, /years of experience/i);
  assert.doesNotMatch(html, /TBD/);
});

test("renders optional sections when data is present", () => {
  const html = renderMemberPage({
    ...minimal, yearsExperience: 12,
    certs: ["EPA 608 Universal"], personal: "Lifelong Layton resident.",
  });
  assert.match(html, /12 years/);
  assert.match(html, /EPA 608 Universal/);
  assert.match(html, /Lifelong Layton resident\./);
});

test("escapes HTML-special characters in body and meta content", () => {
  const html = renderMemberPage({
    ...minimal, role: "Sales & Install", bio: 'He says "fix it" <first>.',
  });
  assert.match(html, /Sales &amp; Install/);
  assert.doesNotMatch(html, /<first>/);
  assert.doesNotMatch(html, /content="[^"]*"[^"]*"[^>]*>/);
});

test("is noindex and canonical to its own URL", () => {
  const html = renderMemberPage(minimal);
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.match(html, /rel="canonical" href="https:\/\/salmonhvac\.com\/meet\/marty-martin\/"/);
});

test("carries per-person Open Graph tags pointing at the OG card", () => {
  const html = renderMemberPage(minimal);
  assert.match(html, /property="og:title" content="[^"]*Marty Martin/);
  assert.match(html, /property="og:image" content="https:\/\/salmonhvac\.com\/assets\/images\/og\/meet-marty-martin\.jpg"/);
  assert.match(html, /property="og:url" content="https:\/\/salmonhvac\.com\/meet\/marty-martin\/"/);
});

test("title stays within 60 characters", () => {
  const html = renderMemberPage(minimal);
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  assert.ok(title.length <= 60, `title is ${title.length} chars: ${title}`);
});

test("includes the partial region markers build.mjs syncs", () => {
  const html = renderMemberPage(minimal);
  for (const p of ["nav", "cta", "footer"]) {
    assert.match(html, new RegExp(`<!-- PARTIAL:${p}:start -->`));
    assert.match(html, new RegExp(`<!-- PARTIAL:${p}:end -->`));
  }
});

test("links the office phone and no personal contact", () => {
  const html = renderMemberPage(minimal);
  assert.match(html, /href="tel:\+18013970030"/);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/generate-team-pages.test.mjs`
Expected: FAIL — cannot find module

- [ ] **Step 3: Implement `renderMemberPage(member)` in `scripts/generate-team-pages.mjs`**

Head mirrors `our-team/index.html:1-55` (GTM block, fonts, `style.css?v=7`, `usability.css?v=1`) plus `meet.css`, then the per-person canonical/robots/OG/Twitter tags. Body sections in spec order: header card, about, credentials, what-to-expect, CTA. Nav/CTA/footer are emitted as the partial content wrapped in its region markers, read from `assets/partials/` the way `scripts/generate-ac-repair-city-pages.mjs:17-20` does.

Title format: `Meet <Name> | Salmon HVAC`. Fall back to `Meet <First> | Salmon HVAC` if the full form exceeds 60 characters.

Use one `escapeHtml()` helper for both text and attribute contexts (escaping `& < > " '`).

- [ ] **Step 4: Add the loud-failure tests for bad input**

```js
import { team } from "../data/team.mjs";
import { slugify, assertUniqueSlugs } from "../scripts/lib/team-slug.mjs";
import fs from "node:fs";

test("every roster slug is unique", () => {
  assert.doesNotThrow(() => assertUniqueSlugs(team));
});

test("every roster slug matches slugify(name)", () => {
  for (const m of team) assert.equal(m.slug, slugify(m.name), m.name);
});

test("every referenced photo exists on disk", () => {
  for (const m of team.filter(x => x.photo)) {
    assert.ok(fs.existsSync(`.${m.photo}`), `missing photo for ${m.name}: ${m.photo}`);
  }
});
```

- [ ] **Step 5: Implement `main()` — write each page, calling `assertUniqueSlugs` and the photo-existence check first so a bad roster fails the build**

- [ ] **Step 6: Run the generator and the full test suite**

Run: `node scripts/generate-team-pages.mjs && node --test tests/ && ls meet | wc -l`
Expected: tests PASS; `33`

- [ ] **Step 7: Commit**

```bash
git add scripts/generate-team-pages.mjs tests/generate-team-pages.test.mjs meet/
git commit -m "feat: generate per-member intro pages at /meet/<slug>/"
```

---

### Task 4: Profile page styles

**Files:**
- Create: `assets/css/meet.css`

**Interfaces:**
- Consumes: the class names emitted by `renderMemberPage` in Task 3.

- [ ] **Step 1: Write `assets/css/meet.css`, unminified, in the style of `assets/css/usability.css`**

Mobile-first — these open on a phone, from a text, one-handed. Use the existing custom properties (`--brand-magenta`, `--brand-ice`, `--gradient-brand`, `--shadow-md`, `--dark-bg`) rather than literal colors. Headshot renders at 160px circular on mobile, 200px from 768px up, reusing the `.flip-card-avatar` treatment (`assets/css/style.css`, `.flip-card-avatar`) for the initials fallback so photo and no-photo members look like one system.

- [ ] **Step 2: Verify the page renders**

Run: `npx serve . -l 3999 &` then open `http://localhost:3999/meet/luke-salmon/` and `http://localhost:3999/meet/marty-martin/`
Expected: a photo member and an initials member both render complete, with no empty sections on the initials one.

- [ ] **Step 3: Commit**

```bash
git add assets/css/meet.css
git commit -m "feat: add profile page styles for /meet/ pages"
```

---

### Task 5: Build integration

**Files:**
- Modify: `scripts/stage-public.mjs` (`PUBLIC_DIRS`, line ~16-29)
- Modify: `scripts/generate-sitemap.mjs` (`NOINDEX_PATHS`, line ~31)
- Modify: `netlify.toml` (`[build] command`, line ~12)

**Interfaces:**
- Consumes: `scripts/generate-team-pages.mjs` from Task 3.

- [ ] **Step 1: Write the failing test**

```js
test("sitemap excludes every /meet/ URL", () => {
  const xml = fs.readFileSync("sitemap.xml", "utf8");
  assert.doesNotMatch(xml, /\/meet\//);
});

test("stage-public publishes the meet directory", async () => {
  const src = fs.readFileSync("scripts/stage-public.mjs", "utf8");
  assert.match(src, /"meet"/);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `node scripts/generate-sitemap.mjs && node --test tests/`
Expected: FAIL — `/meet/` URLs present in sitemap; `"meet"` absent from stage-public.

- [ ] **Step 3: Add `"meet"` to `PUBLIC_DIRS` in `scripts/stage-public.mjs`**

Alphabetical position, between `"get-quote"` and `"our-team"`.

- [ ] **Step 4: Change `NOINDEX_PATHS` to a prefix check in `scripts/generate-sitemap.mjs`**

Keep the existing exact entries (`/thank-you/`, `/commercial-portfolio/`) working; add `/meet/` as a prefix so all 33 are covered without listing them.

- [ ] **Step 5: Add the generator to the front of the Netlify build command in `netlify.toml`**

`node scripts/generate-team-pages.mjs && node scripts/build.mjs && ...` — it must run before `build.mjs` so partial syncing sees the new pages.

- [ ] **Step 6: Run the full build chain and tests**

Run: `node scripts/generate-team-pages.mjs && node scripts/build.mjs && node scripts/generate-sitemap.mjs && node scripts/stage-public.mjs && node --test tests/ && ls dist/meet | wc -l`
Expected: tests PASS; `33` — this proves the pages actually reach `dist/`, the step most likely to be missed.

- [ ] **Step 7: Commit**

```bash
git add scripts/stage-public.mjs scripts/generate-sitemap.mjs netlify.toml tests/
git commit -m "build: publish and noindex /meet/ pages"
```

---

### Task 6: Link preview cards

**Files:**
- Create: `scripts/generate-team-og-cards.mjs`
- Create (output, committed): `assets/images/og/meet-<slug>.jpg`

**Interfaces:**
- Consumes: `team` from Task 2.
- Produces: one 1200x630 JPEG per member at `assets/images/og/meet-<slug>.jpg`.

- [ ] **Step 1: Implement the card compositor using `sharp`**

1200x630. Brand background using `--gradient-brand` colors (`#e56cc3` -> `#98f2ff`) over `--dark-bg` `#0d0d0d`. Left: the headshot cropped to a circle (`sharp.resize({ fit: "cover" })` plus an SVG circle mask), or the member's initials in Rajdhani on the same circular treatment when `photo` is `null`. Right: name, role, and the Salmon logo from `assets/images/logo-salmon.png`.

Text is rendered by composing an SVG layer — `sharp` has no text primitive.

**Not added to the Netlify build command.** Run locally so production deploys never depend on `sharp` resolving on the build image.

- [ ] **Step 2: Generate all cards**

Run: `node scripts/generate-team-og-cards.mjs && ls assets/images/og | wc -l`
Expected: `33`

- [ ] **Step 3: Verify dimensions and spot-check two cards**

Run: `node -e 'const s=require("sharp");["luke-salmon","marty-martin"].forEach(n=>s(`assets/images/og/meet-${n}.jpg`).metadata().then(m=>console.log(n,m.width+"x"+m.height)))'`
Expected: both `1200x630`

Open both images and confirm the face is not cropped through and the initials card reads as deliberate.

- [ ] **Step 4: Commit**

```bash
git add scripts/generate-team-og-cards.mjs assets/images/og/
git commit -m "feat: generate 1200x630 link preview cards for /meet/ pages"
```

---

### Task 7: Deploy and verify the preview

**Files:**
- None created. Verification only.

- [ ] **Step 1: Run the full suite and build chain clean**

Run: `node --test tests/ && node scripts/generate-team-pages.mjs && node scripts/build.mjs`
Expected: all PASS

- [ ] **Step 2: Confirm `/our-team/` is unchanged**

Run: `git diff --stat our-team/index.html`
Expected: no output

- [ ] **Step 3: Deploy**

Run: `./scripts/deploy.sh`

- [ ] **Step 4: Verify the live page and its preview**

- `https://salmonhvac.com/meet/luke-salmon/` loads (proves `PUBLIC_DIRS` took effect).
- `https://salmonhvac.com/sitemap.xml` contains no `/meet/`.
- Paste a `/meet/` URL into a real text message and confirm the card shows the face, name, and role. Reading the meta tags is not sufficient — this is the feature's whole point.

- [ ] **Step 5: Report the URL pattern for the dispatch automations**

`https://salmonhvac.com/meet/<first>-<last>/`, lowercase, hyphenated.
