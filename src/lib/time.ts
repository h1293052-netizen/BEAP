const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Singapore",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "18 Nov 2026 · 09:10 SGT" */
export function formatSgt(d: Date | string): string {
  const p: Record<string, string> = {};
  for (const x of parts.formatToParts(typeof d === "string" ? new Date(d) : d)) p[x.type] = x.value;
  return `${p.day} ${p.month} ${p.year} · ${p.hour}:${p.minute} SGT`;
}
