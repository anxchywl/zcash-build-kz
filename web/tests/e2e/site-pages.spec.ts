import { expect, test } from "@playwright/test";
import evidence from "../../../docs/evidence.json";

const INTERNAL = ["/", "/try", "/agents", "/dashboard", "/evidence", "/pricing", "/setup"];

test("every header and footer link stays on the site and answers 200, the source link opens GitHub in a new tab", async ({ page, request }) => {
  test.setTimeout(90_000);
  const internal = new Set<string>();
  for (const path of INTERNAL) {
    await page.goto(path);
    const links = await page.locator("header a, footer a").evaluateAll((all) =>
      all.map((a) => ({ href: a.getAttribute("href") ?? "", target: a.getAttribute("target"), rel: a.getAttribute("rel") })),
    );
    for (const { href, target, rel } of links) {
      if (href.startsWith("https://github.com/")) expect([target, rel], `${path} ${href}`).toEqual(["_blank", "noopener"]);
      else {
        expect(href, `${path} links to ${href}`).toMatch(/^\//);
        internal.add(href);
      }
    }
  }
  for (const href of internal) expect((await request.get(href)).status(), href).toBe(200);
});

test("the footer shows the four links with the GitHub hint", async ({ page }) => {
  await page.goto("/pricing");
  const footer = page.getByRole("navigation", { name: "Footer" });
  await expect(footer.getByRole("link", { name: "Source code (opens GitHub)" })).toBeVisible();
  for (const [name, href] of [["Testnet setup", "/setup"], ["Payment evidence", "/evidence"], ["Price list", "/pricing"]]) {
    await expect(footer.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
});

test("evidence lists every published payment with an explorer link, and receipts only where they exist", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See each transaction" }).click();
  await expect(page).toHaveURL("/evidence");
  await expect(page.getByRole("heading", { level: 1, name: "Payment evidence" })).toBeVisible();
  const rows = page.getByRole("table", { name: "Published payments" }).getByRole("row");
  await expect(rows).toHaveCount(evidence.entries.length + 1);
  for (const entry of evidence.entries) {
    const link = page.locator(`a[href$="/v1/transactions/${entry.txid}"]`);
    await expect(link).toHaveText(`${entry.txid.slice(0, 10)}...${entry.txid.slice(-8)}`);
  }
  const testCalls = evidence.entries.filter((e) => e.kind === "call" && e.network === "test");
  await expect(page.getByRole("link", { name: "Open receipt" })).toHaveCount(testCalls.length);
  await expect(page.getByText("npm run audit:payments", { exact: true })).toBeVisible();
});

test("pricing shows the same list as the JSON and links to it", async ({ page, request }) => {
  const list = await (await request.get("/.well-known/zatoll.json")).json();
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { level: 1, name: "Price list" })).toBeVisible();
  for (const offer of list.paid) await expect(page.getByRole("table").getByText(offer.path, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "/.well-known/zatoll.json" })).toHaveAttribute("href", "/.well-known/zatoll.json");
});

test("setup shows the fixture commands and the live steps", async ({ page }) => {
  await page.goto("/setup");
  await expect(page.getByText("npm ci")).toBeVisible();
  await expect(page.getByRole("link", { name: "Try a paid call" }).last()).toHaveAttribute("href", "/try");
  await expect(page.getByRole("link", { name: "Try it, on your own machine, on testnet (opens GitHub)" })).toHaveAttribute("href", /#try-it$/);
});

test("evidence gives the one command a judge runs, a real sample and the security links", async ({ page }) => {
  await page.goto("/evidence");
  const section = page.getByRole("region", { name: "Check it yourself" });
  await expect(section).toContainText("npm run verify:judge");
  await expect(section.getByRole("group", { name: "Sample output of verify:judge" })).toContainText("16 of 16 checks passed");
  await expect(section.getByRole("link", { name: "SECURITY.md" })).toHaveAttribute("href", /\/blob\/main\/SECURITY\.md$/);
  await expect(section.getByRole("link", { name: "83 official Zcash test vectors" })).toHaveAttribute("href", /web\/fixtures\/vectors\/README\.md$/);
});

test("evidence shows privacy and trust: what leaks, who is trusted, masking and the auditor's viewing key", async ({ page }) => {
  await page.goto("/evidence");
  const section = page.getByRole("region", { name: "Privacy and trust" });
  await expect(section.getByRole("table", { name: "What stays private and what still leaks" }).getByRole("row")).toHaveCount(7);
  await expect(section.getByRole("table", { name: "Who must be trusted, and for what" }).getByRole("row")).toHaveCount(6);
  await expect(section).toContainText("seed phrases");
  await expect(section).toContainText("the answer says how many were masked");
  await expect(section).toContainText("npm run audit:payments -- --decrypt");
});

test("the landing proof line points to the judge command and to privacy and trust", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Check it all with one command" })).toHaveAttribute("href", "/evidence#verify");
  await main.getByRole("link", { name: "what stays private and who is trusted" }).click();
  await expect(page).toHaveURL("/evidence#privacy");
  await expect(page.getByRole("heading", { level: 2, name: "Privacy and trust" })).toBeInViewport();
});

test("evidence rows run in time order under a column that says what the time is", async ({ page }) => {
  await page.goto("/evidence");
  const table = page.getByRole("table", { name: "Published payments" });
  await expect(table.getByRole("columnheader", { name: "Served or recorded" })).toBeAttached();
  const sorted = [...evidence.entries].sort((a, b) => a.at - b.at);
  const links = table.locator('a[href*="/v1/transactions/"]');
  for (const [i, entry] of sorted.entries()) await expect(links.nth(i)).toHaveAttribute("href", new RegExp(`${entry.txid}$`));
});

test("the landing says any API route works, the AI routes are demos, and links the README section", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main).toContainText("Works with any API route");
  await expect(main).toContainText("The live demos are inspect, which reads a Zcash address with no AI, and summarize and translate.");
  await expect(main.getByRole("link", { name: "Use it in your own API" })).toHaveAttribute("href", /#use-it-in-your-own-api$/);
  await expect(main).toContainText("the price of the demo summary route");
});
