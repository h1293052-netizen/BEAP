import { describe, expect, it } from "vitest";
import { formatSgt } from "./time";

describe("formatSgt", () => {
  it("formats an ISO string in Singapore time", () => {
    expect(formatSgt("2026-11-18T01:10:00Z")).toBe("18 Nov 2026 · 09:10 SGT");
  });
  it("accepts a Date and rolls over the day", () => {
    expect(formatSgt(new Date("2026-11-18T20:05:00Z"))).toBe("19 Nov 2026 · 04:05 SGT");
  });
});
