#!/usr/bin/env node
/**
 * Salmon HVAC - Link preview cards for /meet/<slug>/ pages.
 *
 * When the office texts a customer a /meet/ link, iMessage and Android render a
 * preview card from the page's og:image. The team headshots are 400x500
 * portrait; a preview card wants 1200x630 landscape, and feeding it a portrait
 * image crops a band across the person's face. So we composite a proper card.
 *
 * Run LOCALLY and commit the output - deliberately not part of the Netlify
 * build, so a production deploy never depends on sharp resolving on the build
 * image. Re-run whenever headshots or the roster change.
 *
 * NOTE: text is rendered by librsvg via sharp, which resolves fonts from the
 * system - not from assets/fonts/. Rajdhani is very likely NOT available, so
 * cards render in a fallback sans. fitFontSize() uses a deliberately generous
 * width estimate to absorb that, but if you regenerate on a different machine,
 * open a couple of cards and check the name still fits.
 *
 * Run: node scripts/generate-team-og-cards.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { team } from "../data/team.mjs";
import { MANIFEST_PATH, cardFingerprint } from "./lib/og-manifest.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "assets", "images", "og");

const W = 1200;
const H = 630;
const AVATAR = 360;
const AVATAR_X = 90;
const AVATAR_Y = (H - AVATAR) / 2;
const TEXT_X = AVATAR_X + AVATAR + 70;
const RIGHT_MARGIN = 60;

/** Layout budget for the card's right-hand text column. */
export const CARD = {
  width: W,
  height: H,
  textX: TEXT_X,
  textWidth: W - TEXT_X - RIGHT_MARGIN,
  nameMaxSize: 74,
  roleWrapChars: 26,
  // Rough advance width per character for Rajdhani/DejaVu bold at 1em.
  // Deliberately generous: overflowing the card is worse than a smaller name.
  charWidthRatio: 0.54,
};

/**
 * Largest font size at which `text` still fits the card's text column.
 * @param {string} text
 * @param {number} maxSize
 * @returns {number}
 */
export function fitFontSize(text, maxSize = CARD.nameMaxSize) {
  const budget = CARD.textWidth / (String(text).length * CARD.charWidthRatio);
  return Math.max(34, Math.min(maxSize, Math.floor(budget)));
}

const MAGENTA = "#e56cc3";
const ICE = "#98f2ff";
const DARK = "#0d0d0d";

const escapeXml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const initials = (name) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** Wrap a role onto at most two lines so long titles do not run off the card. */
export function wrap(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function backgroundSvg() {
  return Buffer.from(`
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${DARK}"/>
      <stop offset="100%" stop-color="#1c1c24"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${MAGENTA}"/>
      <stop offset="100%" stop-color="${ICE}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="${W - 80}" cy="${H + 60}" r="300" fill="${MAGENTA}" opacity="0.10"/>
  <circle cx="${W - 200}" cy="-120" r="240" fill="${ICE}" opacity="0.08"/>
  <rect x="0" y="${H - 12}" width="${W}" height="12" fill="url(#accent)"/>
</svg>`);
}

function textSvg(member) {
  const roleLines = wrap(member.role, CARD.roleWrapChars);
  const nameSize = fitFontSize(member.name);
  const roleY = 330;

  const roleMarkup = roleLines
    .map((l, i) => `<text x="${TEXT_X}" y="${roleY + i * 44}" font-family="Rajdhani, 'DejaVu Sans', sans-serif" font-size="38" font-weight="600" fill="${ICE}">${escapeXml(l)}</text>`)
    .join("\n  ");

  return Buffer.from(`
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <text x="${TEXT_X}" y="208" font-family="Rajdhani, 'DejaVu Sans', sans-serif" font-size="27" font-weight="700" letter-spacing="4" fill="#ffffff" opacity="0.72">YOUR SALMON HVAC VISIT</text>
  <text x="${TEXT_X}" y="290" font-family="Rajdhani, 'DejaVu Sans', sans-serif" font-size="${nameSize}" font-weight="700" fill="#ffffff">${escapeXml(member.name)}</text>
  ${roleMarkup}
  <text x="${TEXT_X}" y="${H - 84}" font-family="Inter, 'DejaVu Sans', sans-serif" font-size="27" fill="#ffffff" opacity="0.60">Salmon HVAC &#183; Northern Utah since 1979</text>
</svg>`);
}

function initialsAvatarSvg(member) {
  return Buffer.from(`
<svg width="${AVATAR}" height="${AVATAR}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="av" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${MAGENTA}"/>
      <stop offset="100%" stop-color="${ICE}"/>
    </linearGradient>
  </defs>
  <circle cx="${AVATAR / 2}" cy="${AVATAR / 2}" r="${AVATAR / 2}" fill="url(#av)"/>
  <text x="50%" y="50%" dy="0.35em" text-anchor="middle" font-family="Rajdhani, 'DejaVu Sans', sans-serif" font-size="150" font-weight="700" fill="#ffffff">${escapeXml(initials(member.name))}</text>
</svg>`);
}

const circleMask = Buffer.from(`
<svg width="${AVATAR}" height="${AVATAR}" xmlns="http://www.w3.org/2000/svg">
  <circle cx="${AVATAR / 2}" cy="${AVATAR / 2}" r="${AVATAR / 2}" fill="#fff"/>
</svg>`);

const ringSvg = Buffer.from(`
<svg width="${AVATAR + 16}" height="${AVATAR + 16}" xmlns="http://www.w3.org/2000/svg">
  <circle cx="${(AVATAR + 16) / 2}" cy="${(AVATAR + 16) / 2}" r="${AVATAR / 2 + 5}"
          fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="5"/>
</svg>`);

async function avatarBuffer(member) {
  if (!member.photo) {
    return sharp(initialsAvatarSvg(member)).png().toBuffer();
  }
  const src = path.join(ROOT, member.photo.replace(/^\//, ""));
  if (!fs.existsSync(src)) throw new Error(`Photo missing for ${member.name}: ${member.photo}`);

  return sharp(src)
    .resize(AVATAR, AVATAR, { fit: "cover", position: "top" })
    .composite([{ input: circleMask, blend: "dest-in" }])
    .png()
    .toBuffer();
}

async function buildCard(member) {
  const avatar = await avatarBuffer(member);
  return sharp(backgroundSvg())
    .composite([
      { input: ringSvg, left: AVATAR_X - 8, top: AVATAR_Y - 8 },
      { input: avatar, left: AVATAR_X, top: AVATAR_Y },
      { input: textSvg(member), left: 0, top: 0 },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const active = team.filter((m) => m.active);

  for (const member of active) {
    const buf = await buildCard(member);
    fs.writeFileSync(path.join(OUT_DIR, `meet-${member.slug}.jpg`), buf);
  }

  // Remove cards for anyone off the active roster.
  const keep = new Set(active.map((m) => `meet-${m.slug}.jpg`));
  let pruned = 0;
  for (const file of fs.readdirSync(OUT_DIR)) {
    if (file.startsWith("meet-") && !keep.has(file)) {
      fs.rmSync(path.join(OUT_DIR, file));
      pruned++;
    }
  }

  const manifest = Object.fromEntries(active.map((m) => [m.slug, cardFingerprint(m)]));
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");

  console.log(`Generated ${active.length} OG cards` + (pruned ? `, pruned ${pruned}` : ""));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
