import { test, expect } from "@playwright/test";

test("health endpoint returns healthy status", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.status).toBeDefined();
});

test("login page renders cleanly without CSP script errors", async ({ page }) => {
  const cspErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && /content security policy/i.test(msg.text())) {
      cspErrors.push(msg.text());
    }
  });

  await page.goto("/login");
  await expect(page.locator("#floating_email")).toBeVisible();
  await expect(page.locator("#floating_password")).toBeVisible();
  expect(cspErrors).toEqual([]);
});

test("unauthenticated dashboard request redirects to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test.describe("authenticated critical journeys", () => {
  test.skip(
    !process.env.E2E_EMAIL || !process.env.E2E_PASSWORD,
    "Set E2E_EMAIL and E2E_PASSWORD to run authenticated smoke tests"
  );

  test("login -> chat -> memory -> workflows -> history", async ({ page }) => {
    await page.goto("/login");
    await page.fill("#floating_email", process.env.E2E_EMAIL);
    await page.fill("#floating_password", process.env.E2E_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);

    for (const route of [
      "/dashboard/chat",
      "/dashboard/memory",
      "/dashboard/workflows",
      "/dashboard/history",
    ]) {
      await page.goto(route);
      await expect(page).not.toHaveURL(/\/login/);
      await expect(page.locator("body")).not.toBeEmpty();
    }
  });
});
