#!/usr/bin/env node
/**
 * Salmon HVAC - Team intro page generator.
 *
 * Renders data/team.mjs into /meet/<slug>/index.html - the pages the office
 * texts a customer before a technician or salesperson arrives.
 *
 * Runs first in the Netlify build chain so build.mjs's partial syncing and
 * every downstream generator sees the pages.
 *
 * Run: node scripts/generate-team-pages.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { team } from "../data/team.mjs";
import { slugify, assertUniqueSlugs } from "./lib/team-slug.mjs";
import { cardFingerprint, MANIFEST_PATH } from "./lib/og-manifest.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "meet");
const SITE = "https://salmonhvac.com";
const PHONE_DISPLAY = "(801) 397-0030";
const PHONE_HREF = "tel:+18013970030";

const partial = (name) =>
  fs.readFileSync(path.join(ROOT, "assets", "partials", `${name}.html`), "utf8").trim();

const region = (name) =>
  `<!-- PARTIAL:${name}:start -->\n${partial(name)}\n<!-- PARTIAL:${name}:end -->`;

/** Escape for both HTML text and double-quoted attribute contexts. */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Serialize a JSON-LD object for embedding in a <script> tag.
 *
 * HTML entity escaping is wrong here - browsers do not decode entities inside
 * <script>, so escapeHtml would put a literal "&amp;" in the structured data
 * and a backslash would make the JSON unparseable. Escaping "<" is what keeps
 * a name containing "</script>" from breaking out.
 *
 * @param {object} obj
 * @returns {string}
 */
export function jsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, "\\u003c");
}

const initials = (name) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** `Meet <Full Name> | Salmon HVAC`, shortened to the first name if over 60 chars. */
export function pageTitle(member) {
  const full = `Meet ${member.name} | Salmon HVAC`;
  if (full.length <= 60) return full;
  return `Meet ${member.name.split(/\s+/)[0]} | Salmon HVAC`;
}

export function ogImageUrl(member) {
  return `${SITE}/assets/images/og/meet-${member.slug}.jpg`;
}

function metaDescription(member) {
  return `Meet ${member.name}, ${member.role} at Salmon HVAC. Serving Northern Utah since 1979. Questions before your appointment? Call ${PHONE_DISPLAY}.`;
}

function avatarMarkup(member) {
  if (member.photo) {
    return `<img class="meet-photo" src="${escapeHtml(member.photo)}" alt="${escapeHtml(member.name)}, ${escapeHtml(member.role)} at Salmon HVAC" width="200" height="200">`;
  }
  return `<div class="flip-card-avatar meet-photo meet-photo-initials" aria-hidden="true">${escapeHtml(initials(member.name))}</div>`;
}

function aboutExtras(member) {
  const lines = [];
  if (member.yearsExperience) {
    lines.push(`<li><strong>${escapeHtml(member.yearsExperience)} years</strong> in the HVAC trade</li>`);
  }
  if (member.personal) {
    lines.push(`<li>${escapeHtml(member.personal)}</li>`);
  }
  if (!lines.length) return "";
  return `\n        <ul class="meet-facts">\n          ${lines.join("\n          ")}\n        </ul>`;
}

function credentialsSection(member) {
  if (!member.certs?.length) return "";
  const items = member.certs.map((c) => `<li>${escapeHtml(c)}</li>`).join("\n          ");
  return `
      <section class="meet-section" aria-labelledby="credentials-heading">
        <h2 id="credentials-heading">Certifications</h2>
        <ul class="meet-certs">
          ${items}
        </ul>
      </section>
`;
}

function expectationsSection(member) {
  const arrival = member.customerFacing
    ? "Arrives in a marked Salmon HVAC vehicle, in uniform, with photo ID."
    : "Works behind the scenes to keep your appointment on track.";
  const walkthrough = member.customerFacing
    ? "Walks you through what they find before any work begins - no surprises."
    : "Coordinates scheduling and keeps you informed.";
  return `
      <section class="meet-section meet-expect" aria-labelledby="expect-heading">
        <h2 id="expect-heading">What to expect</h2>
        <ul class="meet-expect-list">
          <li>${escapeHtml(arrival)}</li>
          <li>${escapeHtml(walkthrough)}</li>
          <li>Upfront pricing, agreed before the work starts.</li>
          <li>Licensed and insured. Family owned in Northern Utah since 1979.</li>
        </ul>
      </section>
`;
}

export function renderMemberPage(member) {
  const title = escapeHtml(pageTitle(member));
  const description = escapeHtml(metaDescription(member));
  const url = `${SITE}/meet/${member.slug}/`;
  const ogImage = ogImageUrl(member);
  const name = escapeHtml(member.name);
  const role = escapeHtml(member.role);
  const structuredData = jsonLd({
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    mainEntity: {
      "@type": "Person",
      name: member.name,
      jobTitle: member.role,
      worksFor: {
        "@type": "HVACBusiness",
        name: "Salmon HVAC",
        telephone: PHONE_DISPLAY,
        url: SITE,
      },
    },
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<!-- Google Tag Manager - Deferred -->
<script>
window.dataLayer=window.dataLayer||[];
function _loadGTM(){if(window._gtmLoaded)return;window._gtmLoaded=true;(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-593W9BPW');}
function _queueGTM(){if(window._gtmLoaded)return;clearTimeout(_gtmTimer);('requestIdleCallback'in window)?requestIdleCallback(_loadGTM,{timeout:1500}):setTimeout(_loadGTM,1);}
var _gtmTimer=setTimeout(_loadGTM,10000);
['mousedown','touchstart','keydown','scroll','mousemove'].forEach(function(e){window.addEventListener(e,_queueGTM,{once:true,passive:true});});
</script>
<!-- End Google Tag Manager -->
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${url}">

  <!-- Open Graph -->
  <meta property="og:type" content="profile">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Salmon HVAC">
  <meta property="og:locale" content="en_US">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${ogImage}">

  <!-- Favicon -->
  <link rel="icon" type="image/png" href="/assets/images/logo-salmon-100.png">
  <link rel="apple-touch-icon" href="/assets/images/logo-salmon.png">

  <!-- Fonts -->
  <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/rajdhani-700.woff2" crossorigin>
  <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/inter-var.woff2" crossorigin>
  <link rel="stylesheet" href="/assets/css/fonts.css">

  <!-- Font Awesome -->
  <link rel="stylesheet" href="/assets/css/fontawesome-subset.css" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="/assets/css/fontawesome-subset.css"></noscript>

  <!-- Stylesheets -->
  <link rel="stylesheet" href="/assets/css/style.css?v=7">
  <link rel="stylesheet" href="/assets/css/usability.css?v=1">
  <link rel="stylesheet" href="/assets/css/meet.css?v=1">

  <script type="application/ld+json">
${structuredData}
  </script>
${partial("head-scripts")}
</head>
<body>
<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-593W9BPW"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->

${region("nav")}

  <main class="meet-main">
    <article class="meet-card">

      <header class="meet-hero">
        ${avatarMarkup(member)}
        <p class="meet-eyebrow">Your Salmon HVAC visit</p>
        <h1 class="meet-name">${name}</h1>
        <p class="meet-role">${role}</p>
      </header>

      <section class="meet-section" aria-labelledby="about-heading">
        <h2 id="about-heading">About ${escapeHtml(member.name.split(/\s+/)[0])}</h2>
        <p>${escapeHtml(member.bio)}</p>${aboutExtras(member)}
      </section>
${credentialsSection(member)}${expectationsSection(member)}
      <section class="meet-contact">
        <p>Questions before your appointment?</p>
        <a class="btn btn-primary meet-call" href="${PHONE_HREF}">Call ${PHONE_DISPLAY}</a>
        <p class="meet-contact-note">Our office can answer scheduling questions and reach ${escapeHtml(member.name.split(/\s+/)[0])} directly.</p>
      </section>

    </article>
  </main>

${region("cta")}

${region("footer")}

  <script src="/assets/js/main.js" defer></script>
</body>
</html>
`;
}

/**
 * Reject a roster entry that would render a broken page.
 *
 * Without this, an absent `certs` key throws a cryptic TypeError and an absent
 * `bio` ships the literal word "undefined" to a customer.
 *
 * @param {object} member
 */
export function assertValidMember(member) {
  const who = member && member.name ? String(member.name) : "<unnamed entry>";
  const fail = (msg) => {
    throw new Error(`data/team.mjs - ${who}: ${msg}`);
  };

  for (const field of ["name", "role", "bio", "slug"]) {
    const value = member?.[field];
    if (typeof value !== "string" || !value.trim()) {
      fail(`\`${field}\` must be a non-empty string.`);
    }
  }
  if (!Array.isArray(member.certs)) {
    fail("`certs` must be an array (use [] to omit the section).");
  }
  if (member.slug !== slugify(member.name) && !member.slugOverride) {
    fail(
      `slug "${member.slug}" does not match slugify("${member.name}") = ` +
        `"${slugify(member.name)}". If this is deliberate (two people with the ` +
        `same name), set slugOverride: true on this entry.`
    );
  }
}

/**
 * A page whose og:image 404s is the feature's worst failure: the customer gets a
 * link with no face. Cards are generated locally and committed, so a missing one
 * means someone added a member without running the card script. Stop the build.
 *
 * @param {{name: string, slug: string}[]} members
 */
export function assertOgCardsExist(members) {
  const missing = members.filter(
    (m) => !fs.existsSync(path.join(ROOT, "assets", "images", "og", `meet-${m.slug}.jpg`))
  );
  if (missing.length) {
    throw new Error(
      `Missing link preview card for: ${missing.map((m) => m.name).join(", ")}. ` +
        `Run: node scripts/generate-team-og-cards.mjs`
    );
  }
}

/**
 * Fail if a committed card no longer matches the roster it was rendered from.
 *
 * assertOgCardsExist catches a *missing* card (which covers renames, since the
 * slug changes). This catches a *stale* one: change someone's role, or drop a
 * new headshot at the same path, and the texted preview would still show the
 * old title or the old face.
 *
 * @param {{name: string, slug: string}[]} members
 */
export function assertOgCardsCurrent(members) {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Missing ${MANIFEST_PATH}. Run: node scripts/generate-team-og-cards.mjs`);
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const stale = members.filter((m) => manifest[m.slug] !== cardFingerprint(m));
  if (stale.length) {
    throw new Error(
      `Link preview card out of date for: ${stale.map((m) => m.name).join(", ")}. ` +
        `Run: node scripts/generate-team-og-cards.mjs`
    );
  }
}

/**
 * Delete generated pages for anyone no longer on the active roster, so a
 * departed employee's face does not stay live at a guessable URL.
 *
 * Only removes directories that look like generated pages (they contain an
 * index.html) - a hand-made folder under meet/ is left alone rather than
 * silently vanishing at build time.
 *
 * @param {string} dir
 * @param {Set<string>} keepSlugs
 * @returns {string[]} the slugs removed
 */
export function prunePages(dir, keepSlugs) {
  const removed = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || keepSlugs.has(entry.name)) continue;
    if (!fs.existsSync(path.join(dir, entry.name, "index.html"))) continue;
    fs.rmSync(path.join(dir, entry.name), { recursive: true, force: true });
    removed.push(entry.name);
  }
  return removed.sort();
}

function main() {
  const active = team.filter((m) => m.active);

  // A bad roster must stop the build, never ship a wrong page to a customer.
  assertUniqueSlugs(active);
  assertOgCardsExist(active);
  assertOgCardsCurrent(active);

  for (const m of team) {
    assertValidMember(m);
    if (m.photo && !fs.existsSync(path.join(ROOT, m.photo.replace(/^\//, "")))) {
      throw new Error(`Photo for ${m.name} not found on disk: ${m.photo}`);
    }
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const m of active) {
    const dir = path.join(OUT_DIR, m.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), renderMemberPage(m));
  }

  const pruned = prunePages(OUT_DIR, new Set(active.map((m) => m.slug)));

  console.log(
    `Generated ${active.length} /meet/ pages` +
      (pruned.length ? `, pruned ${pruned.length} (${pruned.join(", ")})` : "")
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
