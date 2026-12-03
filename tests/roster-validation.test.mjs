import { test } from "node:test";
import assert from "node:assert/strict";
import { assertValidMember } from "../scripts/generate-team-pages.mjs";
import { renderMemberPage } from "../scripts/generate-team-pages.mjs";
import { slugify } from "../scripts/lib/team-slug.mjs";
import { team } from "../data/team.mjs";

const complete = {
  slug: "test-person", name: "Test Person", role: "Technician",
  photo: null, bio: "Does the work.", yearsExperience: null,
  certs: [], personal: null, customerFacing: true, active: true,
};

test("a member missing `certs` is rejected by name, not a TypeError", () => {
  const { certs, ...noCerts } = complete;
  assert.throws(() => assertValidMember(noCerts), /Test Person[\s\S]*certs/);
});

test("a member missing `bio` is rejected rather than shipping 'undefined'", () => {
  const { bio, ...noBio } = complete;
  assert.throws(() => assertValidMember(noBio), /Test Person[\s\S]*bio/);
});

test("an empty bio is rejected", () => {
  assert.throws(() => assertValidMember({ ...complete, bio: "   " }), /bio/);
});

test("a member missing `role` is rejected", () => {
  const { role, ...noRole } = complete;
  assert.throws(() => assertValidMember(noRole), /role/);
});

test("a complete member passes validation", () => {
  assert.doesNotThrow(() => assertValidMember(complete));
});

test("every real roster member passes validation", () => {
  for (const m of team) assert.doesNotThrow(() => assertValidMember(m), m.name);
});

test("rendering a member with absent optional keys does not throw", () => {
  const bare = { slug: "bare-person", name: "Bare Person", role: "Installer", bio: "Works hard." };
  assert.doesNotThrow(() => renderMemberPage(bare));
  const html = renderMemberPage(bare);
  assert.doesNotMatch(html, /undefined/);
});

test("a name that slugifies to nothing is rejected", () => {
  // An empty slug would write the page to meet/index.html, publishing that
  // person at /meet/ and shadowing the /meet/* fallback for everyone else.
  assert.equal(slugify("\u674E\u96F7"), "");
  assert.throws(
    () => assertValidMember({ ...complete, name: "\u674E\u96F7", slug: "" }),
    /slug/i
  );
});

test("an explicit slugOverride is allowed to differ from slugify(name)", () => {
  assert.doesNotThrow(() =>
    assertValidMember({ ...complete, name: "Tyler Williams", slug: "tyler-williams-2", slugOverride: true })
  );
});

test("a slug that silently differs from the name is rejected", () => {
  assert.throws(
    () => assertValidMember({ ...complete, name: "Tyler Williams", slug: "tyler-williams-2" }),
    /slugOverride/
  );
});
