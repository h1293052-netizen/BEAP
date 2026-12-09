import { useMemo, useState } from "react";
import { viewTitles } from "../../app/access";
import {
  CsvParseError,
  guessMapping,
  importFields,
  parseCsv,
  parseNumber,
  parseXlsxDetailed,
  validateRows,
  type ImportKind,
  type NumberFormat,
} from "../../domain/import";
import { useT } from "../../i18n";
import { Button, Card, Field, Icon, useToast } from "../../ui";
import { importMasterData, logImport } from "./api";

const MAX_BYTES = 10 * 1024 * 1024;
const PREVIEW_ROWS = 20;
const SHOWN_ERRORS = 10;

/** Spreadsheet row of a data row (1-based, as counted by validateRows and the server): the header is row 1. */
const sheetRow = (dataRow: number) => dataRow + 1;

/** Server errors name the data row ("row N: ..."); show them with the spreadsheet row, like client errors. */
function splitServerRow(message: string): { row: number; rest: string } | null {
  const m = /^row (\d+): (.*)$/s.exec(message);
  return m ? { row: sheetRow(Number(m[1])), rest: m[2] } : null;
}

const kindLabels: Record<ImportKind, string> = {
  products: "Products",
  customers: "Customers",
  orders: "Orders (one row per line)",
};

type Loaded = { name: string; headers: string[]; rows: string[][]; formatsUnreadable: boolean; csv: boolean };

const numberFormatLabels: Record<NumberFormat, string> = {
  "comma-point": "1,200.50 (point for decimals)",
  "point-comma": "1.200,50 (comma for decimals)",
};

export function ImportPage() {
  const t = useT();
  const toast = useToast();
  const [kind, setKind] = useState<ImportKind>("products");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [mapping, setMapping] = useState<Record<string, number | null>>({});
  const [fileError, setFileError] = useState("");
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [numberFormat, setNumberFormat] = useState<NumberFormat>("comma-point");

  const fields = importFields[kind];
  // XLSX number cells arrive as stored digits (point decimals), whatever the
  // sheet's display locale, so the choice only applies to CSV text.
  const format: NumberFormat = loaded?.csv ? numberFormat : "comma-point";
  const result = useMemo(
    () => (loaded ? validateRows(kind, loaded.rows, mapping, format) : null),
    [loaded, kind, mapping, format],
  );

  const reset = () => {
    setLoaded(null);
    setMapping({});
    setFileError("");
    setServerError("");
  };

  const changeKind = (k: ImportKind) => {
    setKind(k);
    setServerError("");
    if (loaded) setMapping(guessMapping(loaded.headers, k));
  };

  async function onFile(file: File | undefined) {
    reset();
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xls")) return setFileError(t("Legacy .xls files are not supported. Save the file as .xlsx or .csv and try again."));
    if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) return setFileError(t("Choose a .csv or .xlsx file."));
    if (file.size > MAX_BYTES) return setFileError(t("This file is over the 10 MB limit."));
    try {
      let table: string[][];
      let formatsUnreadable = false;
      if (lower.endsWith(".csv")) {
        const text = await file.text();
        if (text.includes("�"))
          return setFileError(t("This file is not UTF-8 text. Save it as CSV UTF-8 and try again."));
        table = parseCsv(text);
      } else {
        const x = await parseXlsxDetailed(file);
        table = x.rows;
        formatsUnreadable = x.formatsUnreadable;
      }
      if (table.length < 2) return setFileError(t("The file has no data rows."));
      const [headers, ...rows] = table;
      setLoaded({ name: file.name, headers, rows, formatsUnreadable, csv: lower.endsWith(".csv") });
      setMapping(guessMapping(headers, kind));
    } catch (e) {
      if (e instanceof CsvParseError)
        return setFileError(t("The CSV has a quote that is never closed (near row {row}). Fix the file and try again.", { row: e.row }));
      setFileError(t("Could not read this file. Check that it is a valid spreadsheet."));
    }
  }

  async function runImport() {
    if (!loaded || !result || result.errors.length || !result.valid.length) return;
    setBusy(true);
    setServerError("");
    let res;
    try {
      res = await importMasterData(kind, result.valid);
    } catch (e) {
      setServerError(e instanceof Error && e.message ? e.message : t("Could not import this file. Try again."));
      setBusy(false);
      return;
    }
    toast.show(t("{inserted} added, {updated} updated", { inserted: res.inserted, updated: res.updated }));
    try {
      await logImport(kind, res, loaded.name);
    } catch {
      toast.show(t("Imported, but the audit record could not be saved."));
    }
    setBusy(false);
    reset();
  }

  const errorAt = (row: number, field: string) =>
    result?.errors.find((e) => e.row === row && e.field === field)?.message;
  const mappedFields = fields.filter((f) => mapping[f.key] != null);
  const label = (key: string) => t(fields.find((f) => f.key === key)?.label ?? key);
  const warnOrders = kind === "orders";

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t(viewTitles.import)}</h1>
          <p>{t("Load master data exported from NAV as a spreadsheet.")}</p>
        </div>
      </div>

      <Card>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
          <Field label={t("What are you importing?")}>
            <select value={kind} onChange={(e) => changeKind(e.target.value as ImportKind)}>
              {(Object.keys(kindLabels) as ImportKind[]).map((k) => (
                <option key={k} value={k}>
                  {t(kindLabels[k])}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("File")} hint={t("CSV or XLSX, up to 10 MB")}>
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </Field>
        </div>
        {warnOrders && (
          <div className="alert warning" role="note">
            <Icon name="alert" size={16} />
            <div>
              <b>{t("Re-importing an order updates it")}</b>
              <p>
                {t(
                  "Existing orders are updated in place. Lines are matched by line number, or by their order in the file when there is no line number column; lines missing from the file are removed. Columns that are not in the file keep their saved values; empty cells clear them.",
                )}
              </p>
            </div>
          </div>
        )}
        {fileError && (
          <div className="alert error" role="alert">
            <Icon name="alert" size={16} />
            <div>
              <b>{fileError}</b>
            </div>
          </div>
        )}
      </Card>

      {loaded && result && (
        <>
          <Card>
            <h3>{t("Match columns")}</h3>
            <p>{t("{file}: {count} data rows", { file: loaded.name, count: loaded.rows.length })}</p>
            {loaded.csv && (
              <div style={{ maxWidth: 320, marginBottom: 12 }}>
                <Field label={t("Number format")} hint={t("How numbers are written in this CSV file.")}>
                  <select value={numberFormat} onChange={(e) => setNumberFormat(e.target.value as NumberFormat)}>
                    {(Object.keys(numberFormatLabels) as NumberFormat[]).map((f) => (
                      <option key={f} value={f}>
                        {t(numberFormatLabels[f])}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
              {fields.map((f) => (
                <Field key={f.key} label={`${t(f.label)}${f.required ? " *" : ""}`}>
                  <select
                    value={mapping[f.key] ?? ""}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, [f.key]: e.target.value === "" ? null : Number(e.target.value) }))
                    }
                  >
                    <option value="">{t("Not in file")}</option>
                    {loaded.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `(${i + 1})`}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
          </Card>

          <Card>
            <h3>{t("Preview")}</h3>
            {loaded.formatsUnreadable && (
              <div className="alert warning" role="note">
                <Icon name="alert" size={16} />
                <div>
                  <b>{t("Could not read cell formats")}</b>
                  <p>
                    {t("Check that codes with leading zeros (SKU, codes, order references) are correct before importing.")}
                  </p>
                </div>
              </div>
            )}
            {result.errors.length > 0 && (
              <div className="alert error" role="alert">
                <Icon name="alert" size={16} />
                <div>
                  <b>{t("{count} problems to fix before importing", { count: result.errors.length })}</b>
                  {result.errors.slice(0, SHOWN_ERRORS).map((e) => (
                    <p key={`${e.row}-${e.field}`}>
                      {t("Row {row}", { row: sheetRow(e.row) })} · {label(e.field)}: {t(e.message)}
                    </p>
                  ))}
                  {result.errors.length > SHOWN_ERRORS && (
                    <p>{t("and {count} more", { count: result.errors.length - SHOWN_ERRORS })}</p>
                  )}
                </div>
              </div>
            )}
            {serverError && (
              <div className="alert error" role="alert">
                <Icon name="alert" size={16} />
                <div>
                  <b>{t("The server rejected this import. Nothing was changed.")}</b>
                  <p>
                    {(() => {
                      const r = splitServerRow(serverError);
                      return r ? `${t("Row {row}", { row: r.row })} · ${r.rest}` : serverError;
                    })()}
                  </p>
                </div>
              </div>
            )}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{t("Row")}</th>
                    {mappedFields.map((f) => (
                      <th key={f.key}>{t(f.label)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loaded.rows.slice(0, PREVIEW_ROWS).map((cells, i) => (
                    <tr key={i}>
                      <td>{sheetRow(i + 1)}</td>
                      {mappedFields.map((f) => {
                        const msg = errorAt(i + 1, f.key);
                        const raw = cells[mapping[f.key] as number] ?? "";
                        // Number columns show the value as it will be imported; the file's text is in the title.
                        const parsed = f.type === "number" && !msg && raw.trim() ? parseNumber(raw.trim(), format) : null;
                        return (
                          <td
                            key={f.key}
                            title={msg ? t(msg) : parsed !== null ? t("In file: {raw}", { raw }) : undefined}
                            aria-invalid={msg ? true : undefined}
                            style={msg ? { background: "var(--red-soft)" } : undefined}
                          >
                            {parsed !== null ? String(parsed) : raw}
                            {msg && <small>{t(msg)}</small>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <small>{t("Row numbers match the spreadsheet: row 1 is the header.")}</small>
            {loaded.rows.length > PREVIEW_ROWS && (
              <small>{t("Showing the first {count} rows", { count: PREVIEW_ROWS })}</small>
            )}
            <div className="button-row" style={{ marginTop: 12 }}>
              <Button
                icon="upload"
                onClick={() => void runImport()}
                disabled={busy || result.errors.length > 0 || result.valid.length === 0}
              >
                {t("Import {count} rows", { count: result.valid.length })}
              </Button>
              <Button variant="ghost" onClick={reset} disabled={busy}>
                {t("Cancel")}
              </Button>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
