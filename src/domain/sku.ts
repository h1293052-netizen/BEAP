export const nearMissKind = (field: string, observed: string, expected: string): "swap" | "one" | null => {
  if (field !== "SKU" || observed === expected || observed.length !== expected.length) return null;
  const diffs = [...observed]
    .map((char, index) => (char !== expected[index] ? index : -1))
    .filter((index) => index >= 0);
  if (
    diffs.length === 2 &&
    diffs[1] === diffs[0] + 1 &&
    observed[diffs[0]] === expected[diffs[1]] &&
    observed[diffs[1]] === expected[diffs[0]]
  )
    return "swap";
  if (diffs.length === 1) return "one";
  return null;
};
