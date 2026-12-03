import { test } from "node:test";
import assert from "node:assert/strict";
import { fitFontSize, CARD, wrap } from "../scripts/generate-team-og-cards.mjs";
import { team } from "../data/team.mjs";

test("short names use the full display size", () => {
  assert.equal(fitFontSize("Sal Coria", CARD.nameMaxSize), CARD.nameMaxSize);
});

test("long names shrink rather than overflow the card", () => {
  const size = fitFontSize("Christian Micromic", CARD.nameMaxSize);
  assert.ok(size < CARD.nameMaxSize, `expected shrink, got ${size}`);
});

test("every roster name fits inside the card's text column", () => {
  for (const m of team) {
    const size = fitFontSize(m.name, CARD.nameMaxSize);
    const width = m.name.length * size * CARD.charWidthRatio;
    assert.ok(
      width <= CARD.textWidth,
      `${m.name} renders ~${Math.round(width)}px wide, budget is ${CARD.textWidth}px`
    );
  }
});

test("every roster role fits within two wrapped lines", () => {
  for (const m of team) {
    const lines = wrap(m.role, CARD.roleWrapChars);
    assert.ok(lines.length <= 2, `${m.role} wrapped to ${lines.length} lines`);
    assert.equal(lines.join(" "), m.role, `${m.role} was truncated`);
  }
});

test("every active member has a committed OG card on disk", async () => {
  const fs = await import("node:fs");
  for (const m of team.filter((x) => x.active)) {
    assert.ok(
      fs.existsSync(`assets/images/og/meet-${m.slug}.jpg`),
      `no OG card for ${m.name}; run: node scripts/generate-team-og-cards.mjs`
    );
  }
});

test("the page generator refuses to build a member with no OG card", async () => {
  const { assertOgCardsExist } = await import("../scripts/generate-team-pages.mjs");
  assert.throws(
    () => assertOgCardsExist([{ name: "Ghost Tech", slug: "ghost-tech", active: true }]),
    /Ghost Tech[\s\S]*generate-team-og-cards/
  );
});
