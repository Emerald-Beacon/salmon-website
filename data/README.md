# Team roster — `data/team.mjs`

Single source of truth for the `/meet/<slug>/` intro pages the office texts to
customers before a visit.

## Add someone

1. Add an entry to the array in `team.mjs`:

   ```js
   {
     slug: "jane-doe",              // must equal the name, lowercased + hyphenated
     name: "Jane Doe",
     role: "Service Technician",
     photo: "/assets/images/team-jane-doe.webp",  // or null for initials
     bio: "One or two sentences.",
     yearsExperience: 8,            // or null to omit the line
     certs: ["EPA 608 Universal"],  // or [] to omit the section
     personal: "Grew up in Kaysville.",  // or null to omit
     customerFacing: true,          // false only for back-office roles
     active: true,
   },
   ```

2. Add the same person to the grid in `our-team/index.html` (a test fails if the
   two drift apart).

3. Regenerate the link preview card and the pages:

   ```bash
   node scripts/generate-team-og-cards.mjs   # needs sharp; run locally, commit the JPG
   node scripts/generate-team-pages.mjs
   npm test
   ```

4. Commit `data/`, `assets/images/og/`, `meet/`, and `our-team/index.html`.

Their page is then live at `https://salmonhvac.com/meet/jane-doe/`.

## When someone leaves

Set `active: false`. The next build deletes their page and their preview card,
and `/meet/<their-slug>/` falls back to `/our-team/`, so a link already sitting
in a customer's text thread doesn't dead-end.

Do **not** delete the entry outright — keep it with `active: false` so the slug
stays reserved.

## After new headshots

Drop the images in `assets/images/`, point `photo` at them, then:

```bash
node scripts/generate-team-og-cards.mjs && node scripts/generate-team-pages.mjs && npm test
```

The preview cards are what customers see in the text message, so they must be
regenerated whenever a photo or a role changes. The build will stop and tell you
if you forget.

## Two people with the same name

Give the second one a distinct `slug` and add `slugOverride: true` to that
entry. Without the flag the build rejects a slug that doesn't match the name.

## Things that stop the build on purpose

- Two people resolving to the same URL.
- A missing or out-of-date preview card.
- A `photo` path that isn't on disk.
- A missing `name`, `role`, `bio`, or `slug`.
- A roster/`our-team` grid mismatch (caught by `npm test`).

A failed Netlify build leaves the previous deploy live — it blocks the bad
change, it doesn't take the site down.
