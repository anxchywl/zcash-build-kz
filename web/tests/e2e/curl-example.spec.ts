import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test("the curl example works as it is written: 402, then the summary for the paid call", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "one run is enough");
  await page.goto("/agents");
  const code = await page.getByRole("group", { name: "Code, Bash" }).innerText();
  const [ask, retry] = code.split("# 2.");
  const bash = (script: string) => execFileSync("bash", ["-c", script], { encoding: "utf8" });

  const first = bash(ask);
  expect(first).toContain("402 Payment Required");
  const callId = first.match(/"callId":"([a-z0-9]+)"/)?.[1];
  expect(callId).toBeDefined();
  // fixture mode pays a call by itself after 4 seconds
  await page.waitForTimeout(5_000);
  const second = bash(`#${retry.replace("your-call-id", callId!)}`);
  expect(second).toContain("200 OK");
  expect(second).toContain(callId);
});
