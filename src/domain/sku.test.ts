import { nearMissKind } from "./sku";

it("detects adjacent swap", () => expect(nearMissKind("SKU", "DT-OAK-108", "DT-OAK-180")).toBe("swap"));
it("detects one-character difference", () => expect(nearMissKind("SKU", "DT-OAK-181", "DT-OAK-180")).toBe("one"));
it("ignores non-SKU fields and equal values", () => {
  expect(nearMissKind("Quantity", "118", "120")).toBeNull();
  expect(nearMissKind("SKU", "DT-OAK-180", "DT-OAK-180")).toBeNull();
});
it("ignores different lengths", () => expect(nearMissKind("SKU", "DT-OAK-1800", "DT-OAK-180")).toBeNull());
