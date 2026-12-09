import {
  availableStock,
  grossRequirement,
  isValidManualRatePct,
  readiness,
  shortageGap,
  usageWastageRate,
} from "./planning";

describe("planning", () => {
  it("prototype baseline: 160 net at 10% → 178 gross; 100 on hand, 20 reserved → gap 98", () => {
    const gross = grossRequirement(160, 0.1);
    expect(gross).toBe(178);
    expect(shortageGap(gross, availableStock(100, 20), 0)).toBe(98);
  });
  it("available stock never negative", () => expect(availableStock(5, 20)).toBe(0));
  it("20% approved scenario → 200 gross, gap 120", () =>
    expect(shortageGap(grossRequirement(160, 0.2), 80, 0)).toBe(120));
  it("confirmed supply closes the gap", () => expect(shortageGap(178, 80, 98)).toBe(0));
  it("usage history 14–17 Nov → 20% wastage", () =>
    expect(usageWastageRate([{ input: 50, net: 40 }, { input: 30, net: 24 }, { input: 20, net: 16 }])).toBe(0.2));
  it("no usage → 0", () => expect(usageWastageRate([])).toBe(0));
  it("manual rate validation", () => {
    expect(isValidManualRatePct("20")).toBe(true);
    expect(isValidManualRatePct("12.55")).toBe(true);
    expect(isValidManualRatePct("100")).toBe(false);
    expect(isValidManualRatePct("12.555")).toBe(false);
    expect(isValidManualRatePct("-1")).toBe(false);
  });
  it("readiness for 10 extra units at 10% (prototype defaults)", () => {
    const r = readiness({ qty: 10, perUnit: 4, hoursPerUnit: 0.5, capacityHours: 8, moq: 10, wastageRate: 0.1, leftoverStock: 0 });
    expect(r).toMatchObject({ needed: 45, hours: 5, matOk: false, capOk: true, moqOk: true, ready: false });
  });
  it("insufficient capacity (4 h) fails capOk", () =>
    expect(readiness({ qty: 10, perUnit: 4, hoursPerUnit: 0.5, capacityHours: 4, moq: 10, wastageRate: 0.1, leftoverStock: 100 }).capOk).toBe(false));
  it("ready when all checks pass; completable follows the prototype formula", () => {
    const r = readiness({ qty: 10, perUnit: 4, hoursPerUnit: 0.5, capacityHours: 8, moq: 10, wastageRate: 0.1, leftoverStock: 100 });
    expect(r.ready).toBe(true);
    expect(r.completable).toBe(22);
  });
  it("non-integer qty is not ready", () =>
    expect(readiness({ qty: 10.5, perUnit: 1, hoursPerUnit: 0.1, capacityHours: 8, moq: 1, wastageRate: 0, leftoverStock: 100 }).ready).toBe(false));
});
