export const availableStock = (onHand: number, reserved: number): number => Math.max(0, onHand - reserved);

// Exact arithmetic. Wastage rates are fractions like 0.07, which floating
// point cannot hold exactly, so 465 / (1 - 0.07) comes out as 500.00000000000006
// and rounds up to 501. Rates are taken as whole basis points (0.07 → 700 of
// 10,000) and quantities as decimals with up to 6 places, and the division is
// done on integers (BigInt), so ceil/floor see the true value.

const BP = 10_000n;

/** Wastage rate as integer basis points (rate × 10,000, rounded). */
const basisPoints = (rate: number): bigint => BigInt(Math.round(rate * 10_000));

/** `x` as an integer `n` and scale `s` with x = n / 10^s (s ≤ 6), or null if x has more decimals. */
function decimal(x: number): { n: bigint; s: bigint } | null {
  if (!Number.isFinite(x)) return null;
  for (let s = 0; s <= 6; s++) {
    const scaled = Math.round(x * 10 ** s);
    if (Number.isSafeInteger(scaled) && Math.abs(scaled / 10 ** s - x) <= Number.EPSILON * Math.max(1, Math.abs(x)))
      return { n: BigInt(scaled), s: BigInt(s) };
  }
  return null;
}

/** ceil(a / b) and floor(a / b) for b > 0 (BigInt division truncates toward zero). */
const ceilDiv = (a: bigint, b: bigint): bigint => (a > 0n ? (a + b - 1n) / b : a / b);
const floorDiv = (a: bigint, b: bigint): bigint => (a >= 0n ? a / b : (a - b + 1n) / b);

/** Quantity to issue so that `netQty` remains after wastage: ceil(netQty / (1 − rate)), exactly. */
export const grossRequirement = (netQty: number, wastageRate: number): number => {
  const keep = BP - basisPoints(wastageRate); // (1 − rate) in basis points
  const q = decimal(netQty);
  if (keep <= 0n || !q) return Math.ceil(netQty / (1 - wastageRate));
  return Number(ceilDiv(q.n * BP, keep * 10n ** q.s));
};

/** Whole units that `stock` covers after wastage: floor(stock × (1 − rate) / perUnit), exactly. */
const completableUnits = (stock: number, wastageRate: number, perUnit: number): number => {
  const keep = BP - basisPoints(wastageRate);
  const st = decimal(stock);
  const pu = decimal(perUnit);
  if (!st || !pu || pu.n <= 0n || keep < 0n) return Math.floor((stock * (1 - wastageRate)) / perUnit);
  return Number(floorDiv(st.n * keep * 10n ** pu.s, pu.n * BP * 10n ** st.s));
};

export const shortageGap = (gross: number, available: number, confirmedSupply: number): number =>
  Math.max(0, gross - available - confirmedSupply);

export const usageWastageRate = (records: { input: number; net: number }[]): number => {
  const input = records.reduce((sum, r) => sum + r.input, 0);
  const net = records.reduce((sum, r) => sum + r.net, 0);
  if (input === 0) return 0;
  return Math.round(((input - net) / input) * 100) / 100;
};

export const isValidManualRatePct = (text: string): boolean => {
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return false;
  const n = Number(text);
  return n >= 0 && n < 100;
};

/** a × b without floating-point drift when both have few decimals (10 × 0.3 is 3, not 3.0000000000000004). */
function exactProduct(a: number, b: number): number {
  const x = decimal(a)!;
  const y = decimal(b)!;
  return Number(x.n * y.n) / 10 ** Number(x.s + y.s);
}

export type ReadinessInput = {
  qty: number;
  perUnit: number;
  hoursPerUnit: number;
  capacityHours: number;
  moq: number;
  wastageRate: number;
  leftoverStock: number;
};

export type ReadinessResult = {
  needed: number;
  hours: number;
  matOk: boolean;
  capOk: boolean;
  moqOk: boolean;
  ready: boolean;
  completable: number;
};

export const readiness = (input: ReadinessInput): ReadinessResult => {
  const { qty, perUnit, hoursPerUnit, capacityHours, moq, wastageRate, leftoverStock } = input;
  const net = decimal(qty) && decimal(perUnit) ? exactProduct(qty, perUnit) : qty * perUnit;
  const needed = grossRequirement(net, wastageRate);
  const hours = qty * hoursPerUnit;
  const matOk = needed <= leftoverStock;
  const capOk = hours <= capacityHours;
  const moqOk = qty >= moq;
  const ready = Number.isInteger(qty) && qty > 0 && matOk && capOk && moqOk;
  const completable = completableUnits(leftoverStock, wastageRate, perUnit);
  return { needed, hours, matOk, capOk, moqOk, ready, completable };
};
