import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { prunePages } from "../scripts/generate-team-pages.mjs";

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "meet-prune-"));
}

/** Make a directory that looks like a generated page. */
function page(dir, slug) {
  fs.mkdirSync(path.join(dir, slug), { recursive: true });
  fs.writeFileSync(path.join(dir, slug, "index.html"), "<html></html>");
}

test("removes the page of someone no longer on the active roster", () => {
  const dir = tmpDir();
  page(dir, "luke-salmon");
  page(dir, "departed-tech");

  const pruned = prunePages(dir, new Set(["luke-salmon"]));

  assert.deepEqual(pruned, ["departed-tech"]);
  assert.ok(fs.existsSync(path.join(dir, "luke-salmon")));
  assert.ok(!fs.existsSync(path.join(dir, "departed-tech")));
});

test("keeps every active member's page", () => {
  const dir = tmpDir();
  for (const s of ["a-one", "b-two", "c-three"]) page(dir, s);

  const pruned = prunePages(dir, new Set(["a-one", "b-two", "c-three"]));

  assert.deepEqual(pruned, []);
  for (const s of ["a-one", "b-two", "c-three"]) {
    assert.ok(fs.existsSync(path.join(dir, s)));
  }
});

test("never deletes loose files, only generated page directories", () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, "README.md"), "hand-written");
  page(dir, "gone");

  prunePages(dir, new Set());

  assert.ok(fs.existsSync(path.join(dir, "README.md")), "loose file must survive");
});

test("leaves a directory that is not a generated page alone", () => {
  // A hand-made folder under meet/ must not silently vanish at build time.
  const dir = tmpDir();
  const keepDir = path.join(dir, "_assets");
  fs.mkdirSync(keepDir);
  fs.writeFileSync(path.join(keepDir, "note.txt"), "keep me");
  page(dir, "old-tech");

  const pruned = prunePages(dir, new Set());

  assert.deepEqual(pruned, ["old-tech"]);
  assert.ok(fs.existsSync(path.join(keepDir, "note.txt")), "_assets must survive");
});
