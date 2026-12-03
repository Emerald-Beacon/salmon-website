import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("sitemap excludes every /meet/ URL", () => {
  const xml = fs.readFileSync("sitemap.xml", "utf8");
  assert.doesNotMatch(xml, /\/meet\//);
});

test("stage-public publishes the meet directory", () => {
  const src = fs.readFileSync("scripts/stage-public.mjs", "utf8");
  assert.match(src, /"meet"/);
});

test("netlify build runs the team page generator before build.mjs", () => {
  const toml = fs.readFileSync("netlify.toml", "utf8");
  const cmd = toml.match(/command = "([^"]*)"/)[1];
  const gen = cmd.indexOf("generate-team-pages.mjs");
  const build = cmd.indexOf("build.mjs");
  assert.ok(gen !== -1, "generate-team-pages.mjs missing from build command");
  assert.ok(gen < build, "generator must run before build.mjs");
});

test("a /meet/* fallback redirect exists so a bad slug is not a bare 404", () => {
  const toml = fs.readFileSync("netlify.toml", "utf8");
  assert.match(toml, /from = "\/meet\/\*"/);
});
