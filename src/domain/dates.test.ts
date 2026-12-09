import { isValidExtractionDate } from "./dates";

const today = new Date(Date.UTC(2026, 10, 18));
it("accepts a real DD/MM/YYYY date within a year", () => expect(isValidExtractionDate("18/11/2026", today)).toBe(true));
it("rejects 31/02/2026", () => expect(isValidExtractionDate("31/02/2026", today)).toBe(false));
it("rejects MM/DD order that overflows", () => expect(isValidExtractionDate("11/18/2026", today)).toBe(false));
it("rejects dates more than a year away", () => {
  expect(isValidExtractionDate("17/11/2025", today)).toBe(false);
  expect(isValidExtractionDate("19/11/2027", today)).toBe(false);
});
it("rejects other formats", () => expect(isValidExtractionDate("2026-11-18", today)).toBe(false));
