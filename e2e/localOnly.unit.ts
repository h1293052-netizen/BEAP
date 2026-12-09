import { describe, expect, it } from "vitest";
import { assertLocalSupabase } from "./localOnly";

describe("assertLocalSupabase", () => {
  it.each(["http://127.0.0.1:54321", "http://localhost:54321", "http://LOCALHOST:8000/"])("allows %s", (url) =>
    expect(() => assertLocalSupabase(url, {})).not.toThrow(),
  );

  it.each([
    "https://abcd.supabase.co",
    "http://127.0.0.1.evil.example:54321",
    "http://localhost.example.com",
    "http://10.0.0.5:54321",
    "not a url",
    "",
  ])("refuses %s with a clear message", (url) =>
    expect(() => assertLocalSupabase(url, {})).toThrow(/local Supabase.*E2E_ALLOW_REMOTE=1/s),
  );

  it("allows a remote URL only with E2E_ALLOW_REMOTE=1", () => {
    expect(() => assertLocalSupabase("https://abcd.supabase.co", { E2E_ALLOW_REMOTE: "1" })).not.toThrow();
    expect(() => assertLocalSupabase("https://abcd.supabase.co", { E2E_ALLOW_REMOTE: "true" })).toThrow();
  });
});
