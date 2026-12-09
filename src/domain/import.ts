import { strFromU8, unzipSync } from "fflate";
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
  const res = Papa.parse<string[]>(clean, { skipEmptyLines: true });
  // An unbalanced quote swallows the following rows into one cell, so it must not pass silently.
  const q = res.errors.find((e) => e.type === "Quotes");
  if (q) throw new CsvParseError(q.row === undefined ? 0 : q.row + 1);
  return res.data;
}

/** The CSV has a quoting error; `row` is the 1-based record where it was found (0 if unknown). */
export class CsvParseError extends Error {
  constructor(public row: number) {
    super(`CSV quoting error near row ${row}`);
  }
}

const pad = (n: number) => String(n).padStart(2, "0");

type PadMap = Map<string, { width: number; digits: string }>;

const partPath = (target: string) => (target.startsWith("/") ? target.slice(1) : `xl/${target}`);

/**
 * Zero-pad widths for number-typed cells of the first sheet, keyed "row,col"
 * (0-based). read-excel-file returns the stored number and drops the display
 * format, so a cell holding 123 formatted "00000" would read as "123". We read
 * the format ourselves from styles.xml and the sheet XML, locating the first
 * sheet the way the parser does (first <sheet> in workbook.xml, its r:id looked
 * up in workbook.xml.rels). Only pure zero-pad formats ("0", "00000", ...) are
 * applied. Returns null when anything needed cannot be resolved or parsed.
 */
async function zeroPadCells(file: File): Promise<PadMap | null> {
  try {
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
    const xml = (name: string) => {
      const f = files[name];
      if (!f) return null;
      const doc = new DOMParser().parseFromString(strFromU8(f), "application/xml");
      return doc.getElementsByTagName("parsererror").length ? null : doc;
    };
    const workbook = xml("xl/workbook.xml");
    const rels = xml("xl/_rels/workbook.xml.rels");
    const firstSheet = workbook?.getElementsByTagName("sheet")[0];
    if (!workbook || !rels || !firstSheet) return null;
    const relId = Array.from(firstSheet.attributes).find((a) => a.localName === "id")?.value;
    let sheetPath: string | undefined;
    let stylesPath = "xl/styles.xml";
    for (const r of Array.from(rels.getElementsByTagName("Relationship"))) {
      const type = r.getAttribute("Type") ?? "";
      const target = r.getAttribute("Target") ?? "";
      if (type.endsWith("/worksheet") && r.getAttribute("Id") === relId) sheetPath = partPath(target);
      if (type.endsWith("/styles")) stylesPath = partPath(target);
    }
    const styles = xml(stylesPath);
    const sheet = sheetPath ? xml(sheetPath) : null;
    if (!styles || !sheet) return null;

    const custom = new Map<string, string>();
    for (const n of Array.from(styles.getElementsByTagName("numFmt")))
      custom.set(n.getAttribute("numFmtId") ?? "", n.getAttribute("formatCode") ?? "");
    const xfs = Array.from(styles.getElementsByTagName("cellXfs")[0]?.getElementsByTagName("xf") ?? []);
    const widthOf = (style: number): number => {
      const id = xfs[style]?.getAttribute("numFmtId") ?? "";
      const code = id === "1" ? "0" : (custom.get(id) ?? "");
      return /^0+$/.test(code) ? code.length : 0;
    };
    const out: PadMap = new Map();
    for (const c of Array.from(sheet.getElementsByTagName("c"))) {
      const t = c.getAttribute("t");
      if (t && t !== "n") continue;
      const width = widthOf(Number(c.getAttribute("s") ?? 0));
      const digits = c.getElementsByTagName("v")[0]?.textContent ?? "";
      const ref = /^([A-Z]+)(\d+)$/.exec(c.getAttribute("r") ?? "");
      if (!width || !ref || !/^\d+$/.test(digits)) continue;
      const col = [...ref[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      out.set(`${Number(ref[2]) - 1},${col}`, { width, digits });
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Reads the first sheet of an .xlsx file as text. Numbers keep the digits
 * stored in the file (parseNumber keeps them as text, so no float rounding);
 * a number-typed cell with a pure zero-pad format (123 shown as 00123) is
 * padded to match what the user sees. Text-typed cells keep their zeros.
 * `formatsUnreadable` is true when the cell formats could not be read, so
 * zero-padded codes may have lost their zeros; callers should warn.
 */
export async function parseXlsxDetailed(file: File): Promise<{ rows: string[][]; formatsUnreadable: boolean }> {
  const data = await readSheet(file, { parseNumber: (s: string) => s });
  const pads = await zeroPadCells(file);
  const rows = data.map((row, r) =>
    row.map((c, i) => {
      const p = pads?.get(`${r},${i}`);
      if (p && String(c) === p.digits) return p.digits.padStart(p.width, "0");
      if (c === null || c === undefined) return "";
      if (c instanceof Date) return `${c.getUTCFullYear()}-${pad(c.getUTCMonth() + 1)}-${pad(c.getUTCDate())}`;
      return String(c);
    }),
  );
  return { rows, formatsUnreadable: pads === null };
}

export async function parseXlsx(file: File): Promise<string[][]> {
  return (await parseXlsxDetailed(file)).rows;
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

/**
 * How numbers are written in a CSV file:
 *   comma-point  1,200.50  (comma or space thousands, point decimals; the default)
 *   point-comma  1.200,50  (point or space thousands, comma decimals; e.g. vi-VN)
 */
export type NumberFormat = "comma-point" | "point-comma";

const numberPatterns: Record<NumberFormat, { plain: RegExp; grouped: RegExp; group: string; dec: string }> = {
  "comma-point": {
    plain: /^\d+(\.\d+)?$/,
    grouped: /^\d{1,3}((,\d{3})+|( \d{3})+)(\.\d+)?$/,
    group: ",",
    dec: ".",
  },
  "point-comma": {
    plain: /^\d+(,\d+)?$/,
    grouped: /^\d{1,3}((\.\d{3})+|( \d{3})+)(,\d+)?$/,
    group: ".",
    dec: ",",
  },
};

/**
 * Parses a non-negative number written in `format`; null when the text is not
 * a number in that format (so "1,200.50" is rejected under point-comma rather
 * than misread). Thousands groups must be exactly three digits; a space
 * (including a no-break space) also works as the thousands separator.
 */
export function parseNumber(s: string, format: NumberFormat = "comma-point"): number | null {
  const t = s.replace(/ /g, " ");
  const p = numberPatterns[format];
  if (!p.plain.test(t) && !p.grouped.test(t)) return null;
  return Number(t.split(" ").join("").split(p.group).join("").replace(p.dec, "."));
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
function convert(fl: ImportField, raw: string, format: NumberFormat): { value: ImportValue } | { message: string } {
  switch (fl.type) {
    case "number": {
      const n = parseNumber(raw, format);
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
 * omitted; empty mapped cells become null (sent explicitly, so the server
 * clears that field). Numbers are read in `format` (default 1,200.50).
 */
export function validateRows(
  kind: ImportKind,
  rows: string[][],
  mapping: Record<string, number | null>,
  format: NumberFormat = "comma-point",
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
      const c = convert(fl, raw, format);
      if ("message" in c) errors.push({ row: i + 1, field: fl.key, message: c.message });
      else out[fl.key] = c.value;
    }
    if (errors.length === before) valid.push(out);
  });
  return { valid, errors };
}
