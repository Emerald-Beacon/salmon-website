/**
 * Salmon HVAC - OG card manifest.
 *
 * Shared by the local card generator (which needs sharp) and the Netlify page
 * generator (which must NOT), so it deliberately imports neither.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export const OG_DIR = path.join(ROOT, "assets", "images", "og");
// Lives in data/, not assets/, so this internal build artifact is not published
// (stage-public.mjs only stages the PUBLIC_DIRS whitelist).
export const MANIFEST_PATH = path.join(ROOT, "data", "og-manifest.json");

/**
 * Hash of everything a card renders from: name, role, and the headshot's bytes.
 *
 * Cards are built locally and committed, so the Netlify build cannot otherwise
 * tell a stale card from a fresh one.
 *
 * @param {{name: string, role: string, photo: string|null}} member
 * @returns {string}
 */
export function cardFingerprint(member) {
  const hash = crypto.createHash("sha256");
  hash.update(`${member.name}|${member.role}|`);
  if (member.photo) {
    const src = path.join(ROOT, member.photo.replace(/^\//, ""));
    hash.update(fs.existsSync(src) ? fs.readFileSync(src) : Buffer.from("MISSING"));
  } else {
    hash.update("INITIALS");
  }
  return hash.digest("hex").slice(0, 16);
}
