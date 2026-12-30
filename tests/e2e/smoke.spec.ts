/**
 * Playwright E2E Smoke Test Specification
 * Run after starting API (:8000) and Web (:3000):
 *   npx playwright test tests/e2e/smoke.spec.ts
 */
export const E2E_SMOKE_ROUTES = [
  "/",
  "/about",
  "/research",
  "/research/models",
  "/research/datasets",
  "/research/experiments",
  "/demo",
  "/login",
  "/register",
  "/forgot-password",
];
