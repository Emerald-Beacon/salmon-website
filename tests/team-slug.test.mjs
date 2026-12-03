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
    /Tyler Williams[\s\S]*Tyler Watts/
  );
});
