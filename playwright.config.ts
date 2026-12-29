import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // production build를 띄워 검사한다. CI에서는 build 단계를 따로 실행한다.
    command: isCI
      ? `pnpm start --hostname 127.0.0.1 --port ${PORT}`
      : `pnpm build && pnpm start --hostname 127.0.0.1 --port ${PORT}`,
    url: BASE_URL,
    // 개발 서버 등 다른 프로세스를 production build로 오인하지 않도록 재사용하지 않는다.
    reuseExistingServer: false,
    timeout: 180_000,
    env: { NODE_ENV: "production" },
  },
});
