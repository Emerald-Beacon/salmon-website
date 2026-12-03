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
  if (!member.certs.length) return "";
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
  {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "url": "${url}",
    "mainEntity": {
      "@type": "Person",
      "name": "${name}",
      "jobTitle": "${role}",
      "worksFor": {
        "@type": "HVACBusiness",
        "name": "Salmon HVAC",
        "telephone": "${PHONE_DISPLAY}",
        "url": "${SITE}"
      }
    }
  }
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

function main() {
  const active = team.filter((m) => m.active);

  // A bad roster must stop the build, never ship a wrong page to a customer.
  assertUniqueSlugs(active);
  assertOgCardsExist(active);

  for (const m of team) {
    if (m.slug !== slugify(m.name)) {
      throw new Error(`Slug "${m.slug}" does not match slugify("${m.name}") = "${slugify(m.name)}".`);
    }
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

  // Prune pages for anyone no longer on the active roster, so a departed
  // employee's face does not stay live at a guessable URL.
  const keep = new Set(active.map((m) => m.slug));
  let pruned = 0;
  for (const entry of fs.readdirSync(OUT_DIR, { withFileTypes: true })) {
    if (entry.isDirectory() && !keep.has(entry.name)) {
      fs.rmSync(path.join(OUT_DIR, entry.name), { recursive: true, force: true });
      pruned++;
    }
  }

  console.log(`Generated ${active.length} /meet/ pages` + (pruned ? `, pruned ${pruned}` : ""));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
