export const isValidExtractionDate = (value: string, today: Date): boolean => {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return false;
  }
  const earliest = new Date(today);
  earliest.setUTCFullYear(today.getUTCFullYear() - 1);
  const latest = new Date(today);
  latest.setUTCFullYear(today.getUTCFullYear() + 1);
  return candidate >= earliest && candidate <= latest;
};
