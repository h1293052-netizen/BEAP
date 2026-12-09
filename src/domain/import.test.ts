import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { CsvParseError, guessMapping, importFields, parseCsv, parseXlsx, validateRows, type ImportKind } from "./import";

const BOM = "﻿";

describe("parseCsv", () => {
  it("throws on an unbalanced quote instead of swallowing rows", () => {
    expect(() => parseCsv('sku,description\nA,"unclosed\nB,two\nC,three')).toThrow(CsvParseError);
  });

  it("strips BOM and keeps diacritics", () =>
    expect(parseCsv(`${BOM}sku,description\nDT-01,Bàn ăn gỗ sồi`)).toEqual([
      ["sku", "description"],
      ["DT-01", "Bàn ăn gỗ sồi"],
    ]));

  it("skips empty lines, handles quoted commas and semicolon delimiters", () => {
    expect(parseCsv('a,b\n\n"1,200",x\n')).toEqual([["a", "b"], ["1,200", "x"]]);
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("keeps leading zeros as text", () => expect(parseCsv("sku\n00123")).toEqual([["sku"], ["00123"]]));
});

const ordersMapping = {
  sku: 0, quantity: 1, order_ref: 2, customer_code: 3, unit: 4, currency: 5, destination: 6,
};
const orderRow = (sku: string, qty: string, extra: Partial<Record<number, string>> = {}) => {
  const r = [sku, qty, "SO-1", "C01", "pcs", "usd", "Singapore"];
  for (const [i, v] of Object.entries(extra)) r[Number(i)] = v as string;
  return r;
};

describe("validateRows", () => {
  it("keeps leading zeros and parses thousands", () => {
    const { valid, errors } = validateRows("orders", [orderRow("00123", "1,200")], ordersMapping);
    expect(errors).toEqual([]);
    expect(valid[0].sku).toBe("00123");
    expect(valid[0].quantity).toBe(1200);
    expect(valid[0].currency).toBe("USD");
  });

  it("accepts space thousands and decimals; rejects junk numbers", () => {
    const ok = validateRows("orders", [orderRow("A", "1 200.5"), orderRow("B", "12")], ordersMapping);
    expect(ok.valid.map((r) => r.quantity)).toEqual([1200.5, 12]);
    const bad = validateRows("orders", [orderRow("A", "12abc")], ordersMapping);
    expect(bad.errors).toEqual([{ row: 1, field: "quantity", message: "Not a valid number" }]);
  });

  it("reports missing required fields by row", () =>
    expect(validateRows("products", [["", "Desc", "pcs"]], { sku: 0, description: 1, unit: 2 }).errors[0]).toEqual({
      row: 1, field: "sku", message: "Required",
    }));

  it("reports a required field with no mapped column on every row", () => {
    const { errors } = validateRows("products", [["a", "b"], ["c", "d"]], { sku: 0, description: 1, unit: null });
    expect(errors).toEqual([
      { row: 1, field: "unit", message: "Required" },
      { row: 2, field: "unit", message: "Required" },
    ]);
  });

  it("parses dates in DD/MM/YYYY and YYYY-MM-DD, rejects impossible ones", () => {
    const m = { ...ordersMapping, due_date: 7 };
    const rows = [
      [...orderRow("A", "1"), "05/03/2027"],
      [...orderRow("B", "1"), "2027-03-05"],
      [...orderRow("C", "1"), "31/02/2027"],
      [...orderRow("D", "1"), "03-05-2027"],
    ];
    const { valid, errors } = validateRows("orders", rows, m);
    expect(valid.map((r) => r.due_date)).toEqual(["2027-03-05", "2027-03-05"]);
    expect(errors).toEqual([
      { row: 3, field: "due_date", message: "Use DD/MM/YYYY or YYYY-MM-DD" },
      { row: 4, field: "due_date", message: "Use DD/MM/YYYY or YYYY-MM-DD" },
    ]);
  });

  it("parses booleans", () => {
    const m = { ...ordersMapping, late_penalty: 7 };
    const rows = ["yes", "No", "TRUE", "0", ""].map((b) => [...orderRow("A", "1"), b]);
    const { valid } = validateRows("orders", rows, m);
    expect(valid.map((r) => r.late_penalty)).toEqual([true, false, true, false, null]);
    expect(validateRows("orders", [[...orderRow("A", "1"), "maybe"]], m).errors).toEqual([
      { row: 1, field: "late_penalty", message: "Use yes/no, true/false or 1/0" },
    ]);
  });

  it("validates customer importance 1 to 5 and omits unmapped optional fields", () => {
    const { valid, errors } = validateRows(
      "customers",
      [["C1", "Công ty Ánh Dương", "4"], ["C2", "X", "9"]],
      { code: 0, name: 1, importance: 2, contact_email: null },
    );
    expect(valid).toEqual([{ code: "C1", name: "Công ty Ánh Dương", importance: 4 }]);
    expect(errors).toEqual([{ row: 2, field: "importance", message: "Must be a whole number from 1 to 5" }]);
  });

  it("does not turn a row with only empty cells into an error-free row", () => {
    const { errors } = validateRows("products", [["", "", ""]], { sku: 0, description: 1, unit: 2 });
    expect(errors).toHaveLength(3);
  });
});

describe("guessMapping", () => {
  it("guesses NAV export headers", () =>
    expect(guessMapping(["No.", "Description", "Qty"], "orders")).toMatchObject({ sku: 0, quantity: 2 }));

  it("matches case- and space-insensitively with aliases", () => {
    expect(guessMapping(["Sell-to Customer No.", " ORDER  REF ", "Item No."], "orders")).toMatchObject({
      customer_code: 0, order_ref: 1, sku: 2,
    });
    expect(guessMapping(["Item No.", "Description", "Unit of Measure"], "products")).toEqual({
      sku: 0, description: 1, unit: 2,
    });
  });

  it("maps unknown columns to null and never uses a column twice", () => {
    const m = guessMapping(["foo", "sku"], "products");
    expect(m).toEqual({ sku: 1, description: null, unit: null });
  });

  it("has a mapping entry for every field of every kind", () => {
    for (const kind of Object.keys(importFields) as ImportKind[])
      expect(Object.keys(guessMapping([], kind))).toEqual(importFields[kind].map((f) => f.key));
  });
});

// A minimal .xlsx built in memory (zip of the required parts).

function xlsx(sheetData: string, sharedStrings: string[]): File {
  const files = {
    "[Content_Types].xml": `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    // Style 1 shows numbers with five digits (123 -> 00123); style 2 is a date.
    "xl/styles.xml": `<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="00000"/></numFmts><fonts count="1"><font/></fonts><fills count="1"><fill/></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    "xl/sharedStrings.xml": `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${sharedStrings.map((s) => `<si><t>${s}</t></si>`).join("")}</sst>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetData}</sheetData></worksheet>`,
  };
  const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
  return new File([zipped.buffer as ArrayBuffer], "t.xlsx");
}

describe("parseXlsx", () => {
  const sheet = (
    `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row>` +
    `<row r="2"><c r="A2" t="s"><v>4</v></c><c r="B2" t="s"><v>5</v></c><c r="C2"><v>1200.5</v></c><c r="D2" s="2"><v>46451</v></c></row>` +
    `<row r="3"><c r="A3" s="1"><v>123</v></c><c r="B3"/><c r="C3"><v>7</v></c></row>`
  );
  const strings = ["sku", "description", "quantity", "due", "00123", "Bàn ăn gỗ sồi"];

  it("returns text cells exactly, numbers as stored digits and dates as ISO", async () => {
    const rows = await parseXlsx(xlsx(sheet, strings));
    expect(rows[0]).toEqual(["sku", "description", "quantity", "due"]);
    // text-typed cell keeps its leading zeros and diacritics
    expect(rows[1].slice(0, 3)).toEqual(["00123", "Bàn ăn gỗ sồi", "1200.5"]);
    expect(rows[1][3]).toBe("2027-03-05");
  });

  it("applies a pure zero-pad number format to a number-typed cell (123 with 00000 gives 00123)", async () => {
    const rows = await parseXlsx(xlsx(sheet, strings));
    expect(rows[2][0]).toBe("00123");
    expect(rows[2][1]).toBe("");
    expect(rows[2][2]).toBe("7"); // unformatted number is untouched
  });

  it("keeps zero padding aligned when the data starts below row 1 and right of column A", async () => {
    const rows = await parseXlsx(xlsx(`<row r="2"><c r="B2" s="1"><v>45</v></c></row>`, []));
    expect(rows.flat()).toContain("00045");
  });

  it("feeds text SKUs from a sheet straight into validation unchanged", async () => {
    const rows = await parseXlsx(xlsx(sheet, strings));
    const { valid } = validateRows("products", [[rows[1][0], rows[1][1], "pcs"]], { sku: 0, description: 1, unit: 2 });
    expect(valid[0]).toEqual({ sku: "00123", description: "Bàn ăn gỗ sồi", unit: "pcs" });
  });
});
