import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("environment isolation", () => {
  it.each([["production", false], ["preview", true], ["development", true], [undefined, true]] as const)(
    "VERCEL_ENV=%s gives PREVIEW_ONLY=%s",
    async (env, expected) => {
      vi.stubEnv("VERCEL_ENV", env);
      vi.resetModules();
      expect((await import("./preview-mode")).PREVIEW_ONLY).toBe(expected);
    },
  );
  it("never enables mock products in production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("USE_MOCK_PRODUCTS", "true");
    vi.resetModules();
    expect((await import("./shopify/env")).USE_MOCK_PRODUCTS).toBe(false);
  });
});
