import { expect, test } from "@playwright/test";

test("for agents shows the live prices and copies the MCP configuration with this origin", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const list = await (await page.request.get("/.well-known/zatoll.json")).json();
  await page.goto("/agents");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "For agents" })).toBeVisible();

  const rows = main.getByRole("table", { name: "What each route costs" }).getByRole("row");
  await expect(rows).toHaveCount(list.paid.length + 1);
  await expect(rows.nth(1)).toContainText("/api/summarize");
  await expect(rows.nth(1)).toContainText(String(list.paid[0].priceZat).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"));
  await expect(rows.nth(1)).toContainText("TAZ");

  await main.getByRole("button", { name: "Copy MCP config" }).click();
  await expect(main.getByRole("status").filter({ hasText: "Copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied).mcpServers.zatoll.args).toContain(new URL(baseURL ?? "").origin);

  await expect(main.getByRole("link", { name: "try a paid call" })).toHaveAttribute("href", "/try");
});

test("the header and the landing page link to for agents", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "For agents" })).toHaveAttribute("href", "/agents");
  await expect(page.getByRole("main").getByRole("link", { name: "For agents" })).toHaveAttribute("href", "/agents");
  await expect(page.getByRole("main")).toContainText(/\d+ real payments: .* All fully shielded\./);
});

test("for agents lists what the agent will not pay and its one limit", async ({ page }) => {
  await page.goto("/agents");
  const main = page.getByRole("main");
  const rows = main.getByRole("table", { name: "What the agent will not pay" }).getByRole("row");
  await expect(rows).toHaveCount(6);
  await expect(rows.nth(2)).toContainText("redirects to another origin");
  await expect(main).toContainText("it cannot tell that an allowed API has changed its own address");
  await expect(main.getByRole("link", { name: "mcp-safety.test.ts" })).toHaveAttribute("href", /tests\/unit\/mcp-safety\.test\.ts$/);
});

test("for agents links the setup page next to the README", async ({ page }) => {
  await page.goto("/agents");
  await expect(page.getByRole("main").getByRole("link", { name: "Run it or pay it" })).toHaveAttribute("href", "/setup");
});
