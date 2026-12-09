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

  describe("exact rounding (no floating-point off-by-one)", () => {
    it("21 @ 30% → 30, 465 @ 7% → 500, 930 @ 7% → 1000", () => {
      expect(grossRequirement(21, 0.3)).toBe(30);
      expect(grossRequirement(465, 0.07)).toBe(500);
      expect(grossRequirement(930, 0.07)).toBe(1000);
    });

    it("matches an exact rational reference for n = 1..2000 at every whole-percent rate 0..50%", () => {
      const mismatches: string[] = [];
      for (let p = 0; p <= 50; p++)
        for (let n = 1; n <= 2000; n++) {
          // ceil(n / (1 - p/100)) = ceil(100n / (100 - p)), in integers.
          const ref = Math.floor((100 * n + (100 - p) - 1) / (100 - p));
          const got = grossRequirement(n, p / 100);
          if (got !== ref) mismatches.push(`${n}@${p}%: ${got} != ${ref}`);
        }
      expect(mismatches.slice(0, 5)).toEqual([]);
    });

    it("handles fractional rates and quantities exactly", () => {
      expect(grossRequirement(100, 0.1255)).toBe(115); // 100 / 0.8745 = 114.35…
      expect(grossRequirement(87.45, 0.1255)).toBe(100); // exactly 100
      expect(grossRequirement(0, 0.2)).toBe(0);
    });

    it("readiness().needed uses the same exact rule", () => {
      const base = { hoursPerUnit: 0.5, capacityHours: 8, moq: 1, leftoverStock: 1000 };
      expect(readiness({ ...base, qty: 21, perUnit: 1, wastageRate: 0.3 }).needed).toBe(30);
      expect(readiness({ ...base, qty: 93, perUnit: 10, wastageRate: 0.07 }).needed).toBe(1000);
      expect(readiness({ ...base, qty: 10, perUnit: 0.3, wastageRate: 0.25 }).needed).toBe(4);
    });

    it("completable stock is floored exactly too", () => {
      // 30 panels at 30% wastage leave exactly 21 usable; 21 units of 1 panel each.
      const r = readiness({ qty: 1, perUnit: 1, hoursPerUnit: 0, capacityHours: 1, moq: 1, wastageRate: 0.3, leftoverStock: 30 });
      expect(r.completable).toBe(21);
      // 500 * (1 - 0.07) is 464.99999999999994 in floating point; exactly 465.
      expect(readiness({ qty: 1, perUnit: 1, hoursPerUnit: 0, capacityHours: 1, moq: 1, wastageRate: 0.07, leftoverStock: 500 }).completable).toBe(465);
      expect(readiness({ qty: 1, perUnit: 0.7, hoursPerUnit: 0, capacityHours: 1, moq: 1, wastageRate: 0.3, leftoverStock: 1 }).completable).toBe(1);
    });

    it("keeps the pinned demo numbers: gap 98 at 10%, gap 120 at 20%", () => {
      expect(shortageGap(grossRequirement(160, 0.1), availableStock(100, 20), 0)).toBe(98);
      expect(shortageGap(grossRequirement(160, 0.2), availableStock(100, 20), 0)).toBe(120);
    });
  });
});
