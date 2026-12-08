export const availableStock = (onHand: number, reserved: number): number => Math.max(0, onHand - reserved);

export const grossRequirement = (netQty: number, wastageRate: number): number => Math.ceil(netQty / (1 - wastageRate));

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
  const needed = Math.ceil((qty * perUnit) / (1 - wastageRate));
  const hours = qty * hoursPerUnit;
  const matOk = needed <= leftoverStock;
  const capOk = hours <= capacityHours;
  const moqOk = qty >= moq;
  const ready = Number.isInteger(qty) && qty > 0 && matOk && capOk && moqOk;
  const completable = Math.floor((leftoverStock * (1 - wastageRate)) / perUnit);
  return { needed, hours, matOk, capOk, moqOk, ready, completable };
};
