import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    // CI builds in the step before, so only start the existing build there
    command: process.env.CI ? `rm -rf .data-e2e && npm run start -- -p ${port}` : `rm -rf .data-e2e && npm run build && npm run start -- -p ${port}`,
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Empty values win over a local variables file, so a developer's operator token or Overpay
    // key never changes what the suite sees.
    env: { DATA_DIR: ".data-e2e", CHAIN_SOURCE: "fixture", ZCASH_NETWORK: "test", OVERPAY_SOURCE: "fixture", OPERATOR_TOKEN: "" },
  },
});
