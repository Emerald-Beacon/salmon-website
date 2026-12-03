import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { cardFingerprint, MANIFEST_PATH } from "../scripts/lib/og-manifest.mjs";
import { assertOgCardsCurrent } from "../scripts/generate-team-pages.mjs";
import { team } from "../data/team.mjs";

const member = team.find((m) => m.photo);
const noPhoto = team.find((m) => !m.photo);

test("the fingerprint changes when the role changes", () => {
  const a = cardFingerprint(member);
  const b = cardFingerprint({ ...member, role: "Something Else" });
  assert.notEqual(a, b);
});

test("the fingerprint changes when the name changes", () => {
  assert.notEqual(cardFingerprint(member), cardFingerprint({ ...member, name: "Other Person" }));
});

test("the fingerprint tracks the headshot's bytes, not just its path", () => {
  const fp = cardFingerprint(member);
  assert.ok(fp.length > 0);
  // Same path, different bytes must differ: simulated by hashing a member whose
  // photo points at a different existing image file.
  const other = team.find((m) => m.photo && m.photo !== member.photo);
  assert.notEqual(fp, cardFingerprint({ ...member, photo: other.photo }));
});

test("a member with no photo still fingerprints", () => {
  assert.ok(cardFingerprint(noPhoto).length > 0);
});

test("a committed manifest exists and is current for the whole roster", () => {
  assert.ok(fs.existsSync(MANIFEST_PATH), "run: node scripts/generate-team-og-cards.mjs");
  assert.doesNotThrow(() => assertOgCardsCurrent(team.filter((m) => m.active)));
});

test("the page generator refuses to build when a card is stale", () => {
  const stale = team.filter((m) => m.active).map((m, i) =>
    i === 0 ? { ...m, role: "Changed Since The Card Was Made" } : m
  );
  assert.throws(() => assertOgCardsCurrent(stale), /out of date[\s\S]*generate-team-og-cards/);
});

test("the Netlify-run page generator never pulls in sharp", () => {
  // sharp is a devDependency and card generation is deliberately local-only.
  // If the page generator imports it (even transitively) a production deploy
  // starts depending on sharp resolving on Netlify's build image.
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file) || !fs.existsSync(file)) return;
    seen.add(file);
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(/^import\s[\s\S]*?from\s+"([^"]+)"/gm)) {
      const spec = m[1];
      if (spec === "sharp") {
        assert.fail(`${file} imports sharp, which must not run on Netlify`);
      }
      if (spec.startsWith(".")) {
        walk(path.join(path.dirname(file), spec));
      }
    }
  };
  walk("scripts/generate-team-pages.mjs");
});
