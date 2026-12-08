import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
export const MAIL_CATCHER = `http://localhost:${Number(process.env.MAIL_CATCHER_PORT ?? 3199)}`;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Runs the production build, so the test sees the same CSP and caching as real users.
  webServer: [
    { command: "node e2e/mail-catcher.mjs", url: `${MAIL_CATCHER}/health`, reuseExistingServer: false },
    {
      command: `npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      // Emails go to the local catcher, so the test can open the confirmation link.
      env: {
        ...(process.env as Record<string, string>),
        APP_URL: `http://localhost:${PORT}`,
        RESEND_API_KEY: "e2e",
        EMAIL_FROM: "Plumbline <e2e@example.test>",
        RESEND_API_URL: `${MAIL_CATCHER}/emails`,
        TRUSTED_PROXY: "none",
      },
    },
  ],
});
