/**
 * Salmon HVAC - Team slug helpers.
 *
 * The /meet/<slug>/ URL must be derivable from a person's name by an outside
 * system (dispatch automations) with no lookup table, so slugging is pure,
 * deterministic, and ASCII-only.
 */

/**
 * Convert a person's name into a URL slug.
 * @param {string} name
 * @returns {string}
 */
export function slugify(name) {
  return String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // strip combining marks (José -> Jose)
    .replace(/['’]/g, "") // drop apostrophes rather than encoding them
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Throw if any two members resolve to the same slug.
 *
 * Two people sharing a URL silently overwrites one page with the other's, which
 * would show a customer the wrong person's face. This must stop the build.
 *
 * @param {{name: string, slug: string}[]} members
 */
export function assertUniqueSlugs(members) {
  const seen = new Map();
  for (const member of members) {
    const existing = seen.get(member.slug);
    if (existing) {
      throw new Error(
        `Duplicate team slug "${member.slug}": ${existing.name} and ${member.name}. ` +
          `Give one of them a distinct slug in data/team.mjs.`
      );
    }
    seen.set(member.slug, member);
  }
}
