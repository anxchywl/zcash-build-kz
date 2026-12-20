import { expect, test } from "@playwright/test";

const IDLE = ["look", "tip", "beep", "twitch", "watch", "wiggle", "wave", "glance", "peek"];

test("left alone, the mascots play idle actions at random, never one twice in a row and never a payment", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  const keeper = page.getByTestId("keeper");
  await expect(keeper).toBeVisible();
  await keeper.evaluate((node) => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    new MutationObserver(() => {
      const act = node.getAttribute("data-act");
      if (act) seen.push(act);
    }).observe(node, { attributes: true, attributeFilter: ["data-act"] });
  });
  for (let i = 0; i < 40; i++) await page.clock.runFor(4000);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen.length).toBeGreaterThan(6);
  for (const act of seen) expect(IDLE).toContain(act);
  seen.slice(1).forEach((act, i) => expect(act).not.toBe(seen[i]));
  expect(new Set(seen).size).toBeGreaterThan(3);
});
