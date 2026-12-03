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

test("OG preview cards are NOT served immutable", () => {
  // The cards are overwritten in place when headshots change. Under the
  // site-wide /assets/images/* immutable rule they would keep serving the old
  // face from CDN and iMessage preview caches for up to a year.
  const toml = fs.readFileSync("netlify.toml", "utf8");
  const block = toml.match(/for = "\/assets\/images\/og\/\*"[\s\S]*?Cache-Control = "([^"]*)"/);
  assert.ok(block, "no cache header rule for /assets/images/og/*");
  assert.doesNotMatch(block[1], /immutable/);
  assert.match(block[1], /must-revalidate/);
});

test("the OG card rule comes after the general images rule so it wins", () => {
  const toml = fs.readFileSync("netlify.toml", "utf8");
  assert.ok(
    toml.indexOf('for = "/assets/images/og/*"') > toml.indexOf('for = "/assets/images/*"'),
    "the /assets/images/og/* rule must be declared after /assets/images/*"
  );
});

test("the /meet/* fallback is a plain 302 that cannot shadow real pages", () => {
  const toml = fs.readFileSync("netlify.toml", "utf8");
  const rule = toml.match(/from = "\/meet\/\*"[\s\S]*?(?=\n\[\[|\n#|$)/)[0];
  assert.match(rule, /status = 302/);
  assert.doesNotMatch(rule, /force\s*=\s*true/);
});
