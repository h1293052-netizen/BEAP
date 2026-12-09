import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty } from "../../ui";
import { planningLeadTimes, planningOrderBy } from "../demo/data";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Shortages view, moved unchanged onto the demo store. */
export function ShortagesPage() {
  const {
    scenario,
    shortageView,
    setShortageView,
    available,
    gross,
    supplierSupply,
    gap,
    openRequirement,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Shortages = () => {
    const requirementRows = [
      {
        order: "SO-26041",
        material: "MAT-OAK-PNL",
        product: "Oak tables",
        need: scenario === "Missing BOM" ? "Unavailable" : `${gross} panels`,
        supply: `${available + supplierSupply} panels`,
        gap:
          scenario === "Missing BOM"
            ? "—"
            : scenario === "No shortages"
              ? "0 panels"
              : `${gap} panels`,
        hasGap: scenario !== "Missing BOM" && scenario !== "No shortages" && gap > 0,
        date: "20 Nov 2026",
        lead: `${planningLeadTimes["MAT-OAK-PNL"]} days`,
        orderBy: planningOrderBy["MAT-OAK-PNL"],
        status:
          scenario === "Missing BOM"
            ? "Missing BOM"
            : scenario === "Stale stock"
              ? "Stock stale"
              : gap
                ? "Overdue"
                : "Covered",
        stale: scenario === "Stale stock",
      },
      {
        order: "SO-26042",
        material: "MAT-STEEL-KIT",
        product: "Chairs",
        need: "20 kits",
        supply: "25 kits",
        gap: "0 kits",
        hasGap: false,
        date: "22 Nov 2026",
        lead: `${planningLeadTimes["MAT-STEEL-KIT"]} days`,
        orderBy: planningOrderBy["MAT-STEEL-KIT"],
        status: "Covered",
        stale: false,
      },
      {
        order: "SO-26043",
        material: "MAT-FABRIC",
        product: "Cushions",
        need: "50 m",
        supply: "55 m",
        gap: "0 m",
        hasGap: false,
        date: "24 Nov 2026",
        lead: `${planningLeadTimes["MAT-FABRIC"]} days`,
        orderBy: planningOrderBy["MAT-FABRIC"],
        status: "Incoming dependency",
        stale: false,
      },
    ];
    const rows =
      shortageView === "Current gaps"
        ? requirementRows.filter((row) => row.hasGap)
        : shortageView === "Stale inputs"
          ? requirementRows.filter((row) => row.stale)
          : requirementRows;
    return (
      <>
        <PageHeader />
        <div className="filter-pills">
          {(["Current gaps", "All requirements", "Stale inputs"] as const).map((option) => (
            <button
              key={option}
              className={shortageView === option ? "active" : ""}
              onClick={() => setShortageView(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <Card>
          {rows.length === 0 ? (
            <Empty
              title={
                shortageView === "Current gaps"
                  ? "No current material gaps"
                  : "No stale planning inputs"
              }
              body={
                shortageView === "Current gaps"
                  ? "All confirmed demand is covered by supply available on or before each need date."
                  : "No requirement is currently flagged with stale stock or planning inputs."
              }
            />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Material / order</th>
                    <th>Gross need</th>
                    <th>Supply by need date</th>
                    <th>Gap</th>
                    <th>Need date</th>
                    <th>Lead time</th>
                    <th>Order-by</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.order}>
                      <td>
                        <b>{row.material}</b>
                        <small>
                          {row.order} · {row.product}
                        </small>
                      </td>
                      <td>{row.need}</td>
                      <td>{row.supply}</td>
                      <td>
                        <b className={row.hasGap ? "danger-text" : ""}>{row.gap}</b>
                      </td>
                      <td>{row.date}</td>
                      <td>{row.lead}</td>
                      <td>{row.orderBy}</td>
                      <td>
                        <Badge
                          tone={row.hasGap ? "red" : row.status === "Covered" ? "green" : "amber"}
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td>
                        <Button
                          variant="secondary"
                          onClick={() => openRequirement(row.order, "shortages")}
                        >
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Shortages()}
    </div>
  );
}
