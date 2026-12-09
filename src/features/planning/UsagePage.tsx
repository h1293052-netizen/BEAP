import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Button, Card, Empty } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Usage view, moved unchanged onto the demo store. */
export function UsagePage() {
  const {
    scenario,
    setModal,
    setUsageInputDraft,
    setUsageNetDraft,
    usageRecords,
    usageTotals,
    usageRate,
    reset,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Usage = () => (
    <>
      <PageHeader
        actions={
          <Button
            icon="plus"
            onClick={() => {
              setUsageInputDraft("10");
              setUsageNetDraft("8");
              setModal("usage");
            }}
          >
            Record sample usage
          </Button>
        }
      />
      {scenario === "No usage data" ? (
        <Card>
          <Empty
            title="No usage records in this preset"
            body="Add a positive input and a net quantity no greater than input to create evidence."
            action={<Button onClick={() => reset("Baseline")}>Restore sample evidence</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="metric-grid three">
            <Card>
              <span className="eyebrow">Actual input</span>
              <strong>
                {usageTotals.input}
                <small> panels</small>
              </strong>
              <p>Across {usageRecords.length} sample records</p>
            </Card>
            <Card>
              <span className="eyebrow">Net used in product</span>
              <strong>
                {usageTotals.net}
                <small> panels</small>
              </strong>
              <p>No recoverable returns</p>
            </Card>
            <Card>
              <span className="eyebrow">Nonrecoverable loss</span>
              <strong>
                {usageTotals.input - usageTotals.net}
                <small> panels</small>
              </strong>
              <p>{usageRate}% of input</p>
            </Card>
          </div>
          <Card>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Work record</th>
                    <th>Material</th>
                    <th>Planned net</th>
                    <th>Actual input</th>
                    <th>Loss</th>
                    <th>Source note</th>
                  </tr>
                </thead>
                <tbody>
                  {usageRecords.map((r, i) => (
                    <tr key={i}>
                      <td>{r.date} 2026</td>
                      <td>
                        <b>{r.work}</b>
                      </td>
                      <td>MAT-OAK-PNL</td>
                      <td>{r.net} panels</td>
                      <td>{r.input} panels</td>
                      <td>
                        <b>{r.input - r.net} panels</b>
                      </td>
                      <td>Production close-out sample</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="info-box wide">
            <b>Simple sample-based calculation</b>
            <p>
              Suggested rate = total nonrecoverable loss ÷ total input ={" "}
              {usageTotals.input - usageTotals.net} ÷ {usageTotals.input} = {usageRate}%. This is
              not an AI accuracy claim. An approved parameter keeps its version until a new proposal
              is approved.
            </p>
          </div>
        </>
      )}
    </>
  );

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Usage()}
    </div>
  );
}
