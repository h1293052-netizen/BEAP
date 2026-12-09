import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rpc: vi.fn(async (_fn: string, _args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }> => ({
    data: { inserted: 1, updated: 0 },
    error: null,
  })),
}));
vi.mock("../../lib/supabase", () => ({ supabase: { rpc: h.rpc } }));

import { I18nProvider } from "../../i18n";
import { ToastProvider } from "../../ui";
import { xlsx } from "../../domain/xlsxFixture";
import { onAccessDenied } from "../../auth/accessDenied";
import { ImportPage } from "./ImportPage";

const BOM = "﻿";
const mount = (lang: "en" | "vi" = "en") =>
  render(
    <I18nProvider lang={lang}>
      <ToastProvider>
        <ImportPage />
      </ToastProvider>
    </I18nProvider>,
  );
const upload = async (name: string, content: string | File, size?: number) => {
  const file = typeof content === "string" ? new File([content], name) : content;
  if (size !== undefined) Object.defineProperty(file, "size", { value: size });
  fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });
};
const importBtn = () => screen.findByRole("button", { name: /^Import \d+ rows?$/ });
const rpcCalls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);

beforeEach(() => {
  h.rpc.mockClear();
  h.rpc.mockImplementation(async () => ({ data: { inserted: 1, updated: 0 }, error: null }));
});

describe("ImportPage", () => {
  it("imports a products CSV with BOM, diacritics and a leading-zero SKU exactly, shows a toast and audits", async () => {
    mount();
    await upload("p.csv", `${BOM}sku,description,unit\n00123,Bàn ăn gỗ sồi,pcs`);
    fireEvent.click(await importBtn());
    await screen.findByText("1 added, 0 updated");
    expect(rpcCalls("import_master_data")[0][1]).toEqual({
      kind: "products",
      rows: [{ sku: "00123", description: "Bàn ăn gỗ sồi", unit: "pcs" }],
    });
    expect(rpcCalls("log_action")[0][1]).toMatchObject({ feature: "Data import", object: "products", view: "import", reason: "p.csv" });
  });

  it("keeps Import disabled while errors remain, marks the cell, and enables after remapping", async () => {
    mount();
    await upload("p.csv", "sku,description,other\nA1,Chair,pcs");
    const btn = await importBtn();
    expect(btn).toBeDisabled(); // unit is not matched
    // Spreadsheet row numbers: the header is row 1, so the first data row is row 2.
    expect(screen.getByRole("alert")).toHaveTextContent("Row 2 · Unit: Required");
    fireEvent.change(screen.getByLabelText("Unit *"), { target: { value: "2" } });
    expect(await importBtn()).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("flags bad cells in the preview", async () => {
    mount();
    fireEvent.change(screen.getByLabelText("What are you importing?"), { target: { value: "orders" } });
    await upload("o.csv", "order_ref,customer_code,sku,quantity,unit,currency,destination,due_date\nSO-1,C1,A,12x,pcs,USD,SG,31/02/2027");
    const [head, row] = await screen.findAllByRole("row");
    expect(within(head).getAllByRole("columnheader")[0]).toHaveTextContent("Row");
    expect(within(row).getAllByRole("cell")[0]).toHaveTextContent(/^2$/);
    expect(screen.getByText("Row numbers match the spreadsheet: row 1 is the header.")).toBeInTheDocument();
    expect(within(row).getByText("Not a valid number")).toBeInTheDocument();
    expect(within(row).getByText("Use DD/MM/YYYY or YYYY-MM-DD")).toBeInTheDocument();
    expect(await importBtn()).toBeDisabled();
  });

  it("surfaces a server error readably and keeps the data for retry", async () => {
    h.rpc.mockImplementation(async () => ({ data: null, error: new Error("row 1: unknown customer code C9") }));
    mount();
    await upload("p.csv", "sku,description,unit\nA,B,C");
    fireEvent.click(await importBtn());
    // The server counts data rows; the page shows the same spreadsheet row as client errors.
    expect(await screen.findByText("Row 2 · unknown customer code C9")).toBeInTheDocument();
    expect(screen.getByText(/Nothing was changed/)).toBeInTheDocument();
    expect(rpcCalls("log_action")).toHaveLength(0);
    expect(await importBtn()).toBeEnabled();
  });

  it("reports an access-denied import error so the account is re-checked", async () => {
    const denied = vi.fn();
    const stop = onAccessDenied(denied);
    h.rpc.mockImplementation(async () => ({ data: null, error: Object.assign(new Error("not allowed: admin only"), { code: "42501" }) }));
    mount();
    await upload("p.csv", "sku,description,unit\nA,B,C");
    fireEvent.click(await importBtn());
    await screen.findByText("not allowed: admin only");
    expect(denied).toHaveBeenCalledTimes(1);
    stop();
  });

  it("shows an error for a CSV with an unclosed quote and imports nothing", async () => {
    mount();
    await upload("p.csv", 'sku,description,unit\nA,"oops,pcs\nB,Desk,pcs');
    expect(await screen.findByText(/quote that is never closed/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Import/ })).not.toBeInTheDocument();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it("warns on the preview when xlsx cell formats cannot be read, and keeps import enabled", async () => {
    mount();
    const rows =
      `<row r="1"><c r="A1" t="inlineStr"><is><t>sku</t></is></c><c r="B1" t="inlineStr"><is><t>description</t></is></c><c r="C1" t="inlineStr"><is><t>unit</t></is></c></row>` +
      `<row r="2"><c r="A2"><v>123</v></c><c r="B2" t="inlineStr"><is><t>Chair</t></is></c><c r="C2" t="inlineStr"><is><t>pcs</t></is></c></row>`;
    await upload("p.xlsx", xlsx(rows, [], { noStyles: true }));
    expect(await screen.findByText("Could not read cell formats")).toBeInTheDocument();
    expect(await importBtn()).toBeEnabled();
  });

  it("does not warn for a readable xlsx", async () => {
    mount();
    const rows =
      `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>` +
      `<row r="2"><c r="A2" s="1"><v>123</v></c><c r="B2" t="s"><v>1</v></c><c r="C2" t="s"><v>2</v></c></row>`;
    await upload("p.xlsx", xlsx(rows, ["sku", "description", "unit"]));
    fireEvent.click(await importBtn());
    await screen.findByText("1 added, 0 updated");
    expect(h.rpc.mock.calls[0][1]).toMatchObject({ rows: [{ sku: "00123" }] });
  });

  it("rejects .xls, other types and files over 10 MB with a message", async () => {
    mount();
    await upload("a.xls", "x");
    expect(await screen.findByText(/\.xls files are not supported/)).toBeInTheDocument();
    await upload("a.pdf", "x");
    expect(await screen.findByText("Choose a .csv or .xlsx file.")).toBeInTheDocument();
    await upload("big.csv", "sku\n1", 10 * 1024 * 1024 + 1);
    expect(await screen.findByText("This file is over the 10 MB limit.")).toBeInTheDocument();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it("explains how re-imported orders are updated and switches the field set", async () => {
    mount();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("What are you importing?"), { target: { value: "orders" } });
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("Re-importing an order updates it");
    expect(note).toHaveTextContent("lines missing from the file are removed");
    expect(note).toHaveTextContent("Columns that are not in the file keep their saved values; empty cells clear them.");
    await upload("o.csv", "No.,Qty\nA,1");
    await screen.findByLabelText("Quantity *");
    expect(screen.getByLabelText("SKU *")).toHaveValue("0");
    expect(screen.getByLabelText("Quantity *")).toHaveValue("1");
  });

  it("sends null for a mapped but empty optional cell and omits unmapped optional fields", async () => {
    mount();
    fireEvent.change(screen.getByLabelText("What are you importing?"), { target: { value: "orders" } });
    await upload(
      "o.csv",
      "order_ref,customer_code,sku,quantity,unit,currency,destination,consignee\nSO-1,C1,A,2,pcs,USD,SG,",
    );
    fireEvent.click(await importBtn());
    await screen.findByText("1 added, 0 updated");
    const [row] = rpcCalls("import_master_data")[0][1].rows as Record<string, unknown>[];
    expect(row).toHaveProperty("consignee", null);
    expect(row).not.toHaveProperty("due_date");
    expect(row).not.toHaveProperty("late_penalty");
    expect(JSON.parse(JSON.stringify(row))).toHaveProperty("consignee", null);
  });

  it("reads numbers in the chosen format and previews the parsed value with the file text in a title", async () => {
    mount();
    fireEvent.change(screen.getByLabelText("What are you importing?"), { target: { value: "orders" } });
    await upload("o.csv", "order_ref,customer_code,sku,quantity,unit,currency,destination,unit_price\nSO-1,C1,A,1.200,pcs,USD,SG,\"1,5\"");
    const format = await screen.findByLabelText(/^Number format/);
    expect(format).toHaveValue("comma-point");
    // Default 1,200.50: "1.200" is 1.2 and "1,5" is not a number.
    let row = (await screen.findAllByRole("row"))[1];
    expect(within(row).getByTitle("In file: 1.200")).toHaveTextContent(/^1\.2$/);
    expect(within(row).getByText("Not a valid number")).toBeInTheDocument();
    fireEvent.change(format, { target: { value: "point-comma" } });
    row = screen.getAllByRole("row")[1];
    expect(within(row).getByTitle("In file: 1.200")).toHaveTextContent(/^1200$/);
    expect(within(row).getByTitle("In file: 1,5")).toHaveTextContent(/^1\.5$/);
    fireEvent.click(await importBtn());
    await screen.findByText("1 added, 0 updated");
    expect(rpcCalls("import_master_data")[0][1].rows).toMatchObject([{ quantity: 1200, unit_price: 1.5 }]);
  });

  it("offers the number format for CSV only (XLSX numbers are read as stored)", async () => {
    mount();
    const rows =
      `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>` +
      `<row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>1</v></c><c r="C2" t="s"><v>2</v></c></row>`;
    await upload("p.xlsx", xlsx(rows, ["sku", "description", "unit", "A1"]));
    await importBtn();
    expect(screen.queryByLabelText(/^Number format/)).not.toBeInTheDocument();
  });

  it("renders in Vietnamese", async () => {
    mount("vi");
    expect(screen.getByLabelText("Bạn muốn nhập dữ liệu gì?")).toBeInTheDocument();
    await upload("p.csv", "sku,description,unit\nA,B,C");
    expect(await screen.findByLabelText(/^Định dạng số/)).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "1.200,50 (dấu phẩy thập phân)" })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Nhập 1 dòng" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Đã thêm 1, cập nhật 0"));
  });
});
