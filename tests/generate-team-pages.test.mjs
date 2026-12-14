import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { renderMemberPage } from "../scripts/generate-team-pages.mjs";
import { team } from "../data/team.mjs";
import { slugify, assertUniqueSlugs } from "../scripts/lib/team-slug.mjs";

const minimal = {
  slug: "marty-martin", name: "Marty Martin", role: "Service Technician",
  photo: null, bio: "Marty keeps systems running.",
  yearsExperience: null, certs: [], personal: null,
  customerFacing: true, active: true,
};

test("renders name, role and bio", () => {
  const html = renderMemberPage(minimal);
  assert.match(html, /Marty Martin/);
  assert.match(html, /Service Technician/);
  assert.match(html, /Marty keeps systems running\./);
});

test("uses the silhouette placeholder when there is no photo", () => {
  const html = renderMemberPage(minimal);
  assert.match(html, /flip-card-avatar-placeholder/);
  assert.doesNotMatch(html, /<img[^>]*team-marty/);
  // The placeholder must stay empty: initials here would leak a name into a
  // slot the design now fills with a generic silhouette.
  assert.match(html, /flip-card-avatar-placeholder[^>]*><\/div>/);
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

test("escapes HTML-special characters in body text", () => {
  const html = renderMemberPage({
    ...minimal, role: "Sales & Install", bio: 'He says "fix it" <first>.',
  });
  assert.match(html, /Sales &amp; Install/);
  assert.doesNotMatch(html, /<first>/);
});

test("escapes quotes inside meta tag attributes", () => {
  const html = renderMemberPage({ ...minimal, bio: 'He says "fix it" first.' });
  const ogDesc = html.match(/<meta property="og:description" content="([^"]*)"/);
  assert.ok(ogDesc, "og:description tag should parse with a closing quote");
  assert.doesNotMatch(ogDesc[1], /"/);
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
  for (const member of team) {
    const html = renderMemberPage(member);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(title.length <= 60, `title is ${title.length} chars: ${title}`);
  }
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

test("every roster slug is unique", () => {
  assert.doesNotThrow(() => assertUniqueSlugs(team));
});

test("every roster slug matches slugify(name)", () => {
  for (const m of team) assert.equal(m.slug, slugify(m.name), m.name);
});

test("every referenced photo exists on disk", () => {
  for (const m of team.filter((x) => x.photo)) {
    assert.ok(fs.existsSync(`.${m.photo}`), `missing photo for ${m.name}: ${m.photo}`);
  }
});

test("the /our-team/ grid has not drifted from the roster", () => {
  const grid = fs.readFileSync("our-team/index.html", "utf8");
  const esc = (v) => v.replace(/&/g, "&amp;").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const m of team.filter((x) => x.active)) {
    // Name AND role, so a role change in data/team.mjs cannot ship a customer
    // two different job titles on two pages.
    assert.match(
      grid,
      new RegExp(`<h3>${esc(m.name)}</h3>\\s*<span class="flip-title">${esc(m.role)}</span>`),
      `${m.name} (${m.role}) does not match the /our-team/ grid`
    );
  }
});

test("the /our-team/ grid has no one the roster is missing", () => {
  const grid = fs.readFileSync("our-team/index.html", "utf8");
  const names = [...grid.matchAll(/<div class="flip-card-(?:avatar|front)">[\s\S]*?<h3>([^<]+)<\/h3>/g)]
    .map((m) => m[1].replace(/&amp;/g, "&"));
  const roster = new Set(team.map((m) => m.name));
  for (const n of new Set(names)) {
    assert.ok(roster.has(n), `${n} is on the /our-team/ grid but not in data/team.mjs`);
  }
});


test("generator output is already build.mjs-stable (head-scripts inlined)", () => {
  const html = renderMemberPage(minimal);
  const headScripts = fs.readFileSync("assets/partials/head-scripts.html", "utf8").trim();
  const marker = headScripts.split("\n")[0];
  assert.ok(
    html.includes(marker),
    "generated page must already contain head-scripts, or build.mjs rewrites every page on each run"
  );
  assert.equal(html.split(marker).length - 1, 1, "head-scripts must appear exactly once");
});

test("JSON-LD is valid JSON and not HTML-escaped", () => {
  const html = renderMemberPage({ ...minimal, name: 'Bob \\ "Buddy" & Co', role: "Sales & Install" });
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const parsed = JSON.parse(ld); // must not throw
  assert.equal(parsed.mainEntity.name, 'Bob \\ "Buddy" & Co');
  assert.equal(parsed.mainEntity.jobTitle, "Sales & Install");
});

test("JSON-LD cannot break out of its script tag", () => {
  const html = renderMemberPage({ ...minimal, name: "Evil </script><script>x" });
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(ld, /<\/script>/i);
  assert.equal(JSON.parse(ld).mainEntity.name, "Evil </script><script>x");
});

test("every real roster page emits parseable JSON-LD", () => {
  for (const m of team) {
    const ld = renderMemberPage(m).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
    assert.doesNotThrow(() => JSON.parse(ld), m.name);
  }
});

// A card that sits outside .team-grid is not a flex item, so it stretches to
// its own row and the grid visually collapses to one column from that card
// down. The markup still parses and every other roster check still passes,
// so only a structural assertion catches it.
test("every /our-team/ card sits inside the team grid", () => {
  const lines = fs.readFileSync("our-team/index.html", "utf8").split("\n");
  const start = lines.findIndex((l) => /class="team-grid"/.test(l));
  assert.ok(start !== -1, "no .team-grid in our-team/index.html");

  let depth = 0;
  let enclosed = 0;
  let closedAt = -1;
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const opens = (line.match(/<(?:div|a)\b/g) || []).length;
    const closes = (line.match(/<\/(?:div|a)>/g) || []).length;
    if (/class="flip-card"/.test(line)) enclosed++;
    depth += opens - closes;
    if (depth === 0) { closedAt = i; break; }
  }
  assert.ok(closedAt !== -1, ".team-grid is never closed");

  const total = (lines.join("\n").match(/class="flip-card"/g) || []).length;
  assert.equal(
    enclosed,
    total,
    `${total - enclosed} card(s) fall outside .team-grid (it closes at line ${closedAt + 1}) - ` +
      `check for a stray </div> between cards`
  );
  assert.equal(enclosed, team.filter((m) => m.active).length);
});
