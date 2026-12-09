import { priorityScore } from "./priorities";

describe("priorityScore", () => {
  it("priority score with default weights 40/30/30", () =>
    expect(priorityScore({ customer: 100, penalty: 100, due: 100 }, { customer: 40, penalty: 30, due: 30 })).toBe(100));
  it("weighted average is rounded", () =>
    expect(priorityScore({ customer: 50, penalty: 20, due: 10 }, { customer: 40, penalty: 30, due: 30 })).toBe(29));
  it("priority weights must total 100", () =>
    expect(() => priorityScore({ customer: 1, penalty: 1, due: 1 }, { customer: 50, penalty: 30, due: 30 })).toThrow(RangeError));
});
