import { useRef } from "react";
import { usageWastageRate } from "../../domain/planning";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Field } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Report view, moved unchanged onto the demo store. */
export function ReportPage() {
  const {
    usageRecords,
    usageTotals,
    usageRate,
    success,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Report = () => (
    <>
      <PageHeader
        actions={
          <Button
            icon="download"
            variant="secondary"
            onClick={() => {
              const csv = `Date,Work order,Net panels,Input panels,Loss panels\\n${usageRecords.map((r) => `${r.date} 2026,${r.work},${r.net},${r.input},${r.input - r.net}`).join("\\n")}`;
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
              a.download = "KodaFlow-wastage-sample.csv";
              a.click();
              success("Synthetic CSV downloaded");
            }}
          >
            Export sample CSV
          </Button>
        }
      />
      <div className="report-filter">
        <Field label="Period">
          <select>
            <option>14–17 Nov 2026</option>
          </select>
        </Field>
        <Field label="Material">
          <select>
            <option>MAT-OAK-PNL · Oak panel</option>
          </select>
        </Field>
        <Button variant="secondary" onClick={() => success("Report filters applied")}>
          Apply
        </Button>
      </div>
      <div className="metric-grid three">
        <Card>
          <span className="eyebrow">Input</span>
          <strong>
            {usageTotals.input}
            <small> panels</small>
          </strong>
          <p>100% of sample input</p>
        </Card>
        <Card>
          <span className="eyebrow">Net in product</span>
          <strong>
            {usageTotals.net}
            <small> panels</small>
          </strong>
          <p>
            {usageTotals.input ? Math.round((usageTotals.net / usageTotals.input) * 100) : 0}% of
            input
          </p>
        </Card>
        <Card>
          <span className="eyebrow">Nonrecoverable loss</span>
          <strong>
            {usageTotals.input - usageTotals.net}
            <small> panels</small>
          </strong>
          <p>{usageRate}% input-loss rate</p>
        </Card>
      </div>
      <Card>
        <div className="section-head">
          <div>
            <h3>Loss rate by sample record</h3>
            <p>Same source records as Production usage</p>
          </div>
          <Badge>14–17 Nov 2026</Badge>
        </div>
        <div className="chart-bars">
          {usageRecords.map((r, i) => {
            const pct = Math.round(usageWastageRate([r]) * 100);
            return (
              <div className="chart-row" key={i}>
                <span>{r.date}</span>
                <div>
                  <i style={{ width: `${pct * 3}%` }} />
                </div>
                <b>{pct}%</b>
                <button className="text-link" onClick={() => navigate("usage")}>
                  {r.work}
                </button>
              </div>
            );
          })}
        </div>
        <div className="info-box">
          <b>Sample scope</b>
          <p>
            This report uses only the listed oak-panel records and does not claim proven
            sustainability or cost savings.
          </p>
        </div>
      </Card>
    </>
  );

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Report()}
    </div>
  );
}
