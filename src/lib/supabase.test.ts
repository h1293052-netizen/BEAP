import { afterEach, describe, expect, it, vi } from "vitest";

describe("supabase client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("imports without config but throws a clear error on first use", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    const { supabase } = await import("./supabase");
    expect(() => supabase.auth).toThrow(/VITE_SUPABASE_URL/);
  });

  it("creates the client when configured", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon");
    const { supabase } = await import("./supabase");
    expect(typeof supabase.from).toBe("function");
  });
});
