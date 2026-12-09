import Papa from "papaparse";
import { readSheet } from "read-excel-file/browser";

export type ImportKind = "products" | "customers" | "orders";
export type FieldType = "text" | "number" | "date" | "bool";
export type ImportField = { key: string; label: string; required: boolean; type: FieldType };
export type ImportValue = string | number | boolean | null;
export type ImportRow = Record<string, ImportValue>;
export type ImportError = { row: number; field: string; message: string };

const f = (key: string, label: string, required: boolean, type: FieldType = "text"): ImportField => ({
  key, label, required, type,
});

/** Fields the server procedure accepts. `label` is an i18n key. */
export const importFields: Record<ImportKind, ImportField[]> = {
  products: [f("sku", "SKU", true), f("description", "Description", true), f("unit", "Unit", true)],
  customers: [
    f("code", "Customer code", true),
    f("name", "Name", true),
    f("importance", "Importance (1-5)", false, "number"),
    f("contact_email", "Contact email", false),
  ],
  orders: [
    f("order_ref", "Order reference", true),
    f("customer_code", "Customer code", true),
    f("sku", "SKU", true),
    f("quantity", "Quantity", true, "number"),
    f("unit", "Unit", true),
    f("unit_price", "Unit price", false, "number"),
    f("currency", "Currency", true),
    f("destination", "Destination", true),
    f("consignee", "Consignee", false),
    f("due_date", "Due date", false, "date"),
    f("late_penalty", "Late penalty", false, "bool"),
    f("line_no", "Line number", false, "number"),
  ],
};

/** Parses CSV text. A leading byte-order mark is removed; blank lines are skipped. */
export function parseCsv(text: string): string[][] {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return Papa.parse<string[]>(clean, { skipEmptyLines: true }).data;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Reads the first sheet of an .xlsx file as text. Numeric cells are given as
 * the digits stored in the file (parseNumber keeps them as text, so no float
 * rounding), but a number-typed cell whose display format adds leading zeros
 * (for example 123 shown as 00123) arrives as "123": the library exposes the
 * stored value, not the formatted text. Cells typed as text keep their zeros.
 */
export async function parseXlsx(file: File): Promise<string[][]> {
  const data = await readSheet(file, { parseNumber: (s: string) => s });
  return data.map((row) =>
    row.map((c) => {
      if (c === null || c === undefined) return "";
      if (c instanceof Date) return `${c.getUTCFullYear()}-${pad(c.getUTCMonth() + 1)}-${pad(c.getUTCDate())}`;
      return String(c);
    }),
  );
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

const aliases: Record<ImportKind, Record<string, string[]>> = {
  products: {
    sku: ["item no", "no", "item number", "product code", "item code"],
    description: ["item description", "name"],
    unit: ["uom", "unit of measure", "base unit of measure"],
  },
  customers: {
    code: ["customer no", "no", "customer code", "customer number"],
    name: ["customer name"],
    importance: ["priority"],
    contact_email: ["email", "e-mail", "contact e-mail", "email address"],
  },
  orders: {
    order_ref: ["order no", "document no", "sales order no", "so no", "order", "order number"],
    customer_code: ["sell-to customer no", "customer no", "customer", "customer number"],
    sku: ["item no", "no", "item number", "product code", "item code"],
    quantity: ["qty", "order quantity"],
    unit: ["uom", "unit of measure"],
    unit_price: ["price", "unit price lcy"],
    currency: ["currency code"],
    destination: ["ship-to city", "ship-to", "ship-to country", "port of discharge"],
    consignee: ["ship-to name", "consignee name"],
    due_date: ["requested delivery date", "delivery date", "shipment date", "promised delivery date"],
    late_penalty: ["penalty", "late delivery penalty"],
    line_no: ["line", "line number", "position"],
  },
};

/** Suggests which column feeds each field. Every field has an entry; unmatched ones are null. */
export function guessMapping(headers: string[], kind: ImportKind): Record<string, number | null> {
  const heads = headers.map(norm);
  const used = new Set<number>();
  const out: Record<string, number | null> = {};
  const find = (names: string[]) => {
    for (const n of names.map(norm)) {
      const i = heads.findIndex((h, idx) => h === n && !used.has(idx));
      if (i >= 0) return i;
    }
    return null;
  };
  // Exact field names win over aliases, so "no" never steals a column that
  // another field names explicitly.
  for (const fl of importFields[kind]) {
    out[fl.key] = find([fl.key, fl.label]);
    if (out[fl.key] !== null) used.add(out[fl.key] as number);
  }
  for (const fl of importFields[kind]) {
    if (out[fl.key] !== null) continue;
    out[fl.key] = find(aliases[kind][fl.key] ?? []);
    if (out[fl.key] !== null) used.add(out[fl.key] as number);
  }
  return out;
}

function parseNumber(s: string): number | null {
  const t = s.replace(/ /g, " ");
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) || /^\d{1,3}( \d{3})+(\.\d+)?$/.test(t))
    return Number(t.replace(/[, ]/g, ""));
  return null;
}

function parseDate(s: string): string | null {
  let y: number, m: number, d: number;
  let r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (r) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) [d, m, y] = [+r[1], +r[2], +r[3]];
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Converts one non-empty cell; returns an error message instead of a value on failure. */
function convert(fl: ImportField, raw: string): { value: ImportValue } | { message: string } {
  switch (fl.type) {
    case "number": {
      const n = parseNumber(raw);
      if (n === null) return { message: "Not a valid number" };
      if (fl.key === "importance" && !(Number.isInteger(n) && n >= 1 && n <= 5))
        return { message: "Must be a whole number from 1 to 5" };
      return { value: n };
    }
    case "date": {
      const d = parseDate(raw);
      return d ? { value: d } : { message: "Use DD/MM/YYYY or YYYY-MM-DD" };
    }
    case "bool": {
      const b = raw.toLowerCase();
      if (["yes", "true", "1"].includes(b)) return { value: true };
      if (["no", "false", "0"].includes(b)) return { value: false };
      return { message: "Use yes/no, true/false or 1/0" };
    }
    default: {
      if (fl.key === "currency") {
        const c = raw.toUpperCase();
        return /^[A-Z]{3}$/.test(c) ? { value: c } : { message: "Use a 3-letter currency code" };
      }
      return { value: raw };
    }
  }
}

/**
 * Validates data rows (no header) against the column mapping. `row` in errors
 * is 1-based within `rows`. Text is trimmed but otherwise kept exactly
 * (diacritics, leading zeros). Optional fields with no mapped column are
 * omitted; empty mapped cells become null.
 */
export function validateRows(
  kind: ImportKind,
  rows: string[][],
  mapping: Record<string, number | null>,
): { valid: ImportRow[]; errors: ImportError[] } {
  const valid: ImportRow[] = [];
  const errors: ImportError[] = [];
  rows.forEach((cells, i) => {
    const out: ImportRow = {};
    const before = errors.length;
    for (const fl of importFields[kind]) {
      const col = mapping[fl.key] ?? null;
      if (col === null && !fl.required) continue;
      const raw = col === null ? "" : (cells[col] ?? "").trim();
      if (raw === "") {
        if (fl.required) errors.push({ row: i + 1, field: fl.key, message: "Required" });
        else out[fl.key] = null;
        continue;
      }
      const c = convert(fl, raw);
      if ("message" in c) errors.push({ row: i + 1, field: fl.key, message: c.message });
      else out[fl.key] = c.value;
    }
    if (errors.length === before) valid.push(out);
  });
  return { valid, errors };
}
