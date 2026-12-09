import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { Searchbar } from "../shared/Searchbar";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Requirements view, moved unchanged onto the demo store. */
export function RequirementsPage() {
  const {
    scenario,
    search,
    setSearch,
    filter,
    setFilter,
    available,
    gross,
    supplierSupply,
    gap,
    openRequirement,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Requirements = () => {
    const requirementStatuses: Record<string, string> = {
      "SO-26041": scenario === "Missing BOM" ? "Missing BOM" : gap ? "Shortage" : "Covered",
      "SO-26042": "Covered",
      "SO-26043": "Incoming dependency",
    };
    const requirementSearch: Record<string, string> = {
      "SO-26041": "SO-26041 Customer A Oak tables MAT-OAK-PNL",
      "SO-26042": "SO-26042 Customer B Chairs MAT-STEEL-KIT",
      "SO-26043": "SO-26043 Customer C Cushions MAT-FABRIC",
    };
    const visibleRequirements = Object.keys(requirementStatuses).filter(
      (id) =>
        (filter === "All" || filter === requirementStatuses[id]) &&
        requirementSearch[id].toLowerCase().includes(search.toLowerCase()),
    );
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search order, product or material..."
          options={["All", "Shortage", "Covered", "Incoming dependency", "Missing BOM"]}
        />
        <Card>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Demand</th>
                  <th>Need date</th>
                  <th>BOM</th>
                  <th>Gross material need</th>
                  <th>Supply by date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRequirements.includes("SO-26041") && (
                  <tr
                    className="row-link"
                    onClick={() => openRequirement("SO-26041", "requirements")}
                  >
                    <td>
                      <b>SO-26041</b>
                      <small>Customer A · Oak tables</small>
                    </td>
                    <td>40 tables</td>
                    <td>20 Nov 2026</td>
                    <td>
                      {scenario === "Missing BOM" ? (
                        <Badge tone="red">Missing BOM</Badge>
                      ) : (
                        <>
                          4 panels / table<small>MAT-OAK-PNL</small>
                        </>
                      )}
                    </td>
                    <td>{scenario === "Missing BOM" ? "Unavailable" : `${gross} panels`}</td>
                    <td>{available + supplierSupply} panels</td>
                    <td>
                      <Badge tone={scenario === "Missing BOM" ? "amber" : gap ? "red" : "green"}>
                        {scenario === "Missing BOM"
                          ? "Missing BOM"
                          : gap
                            ? `${gap} panel gap`
                            : "Covered"}
                      </Badge>
                    </td>
                  </tr>
                )}
                {visibleRequirements.includes("SO-26042") && (
                  <tr
                    className="row-link"
                    onClick={() => openRequirement("SO-26042", "requirements")}
                  >
                    <td>
                      <b>SO-26042</b>
                      <small>Customer B · Chairs</small>
                    </td>
                    <td>20 chairs</td>
                    <td>22 Nov</td>
                    <td>
                      1 kit / unit<small>MAT-STEEL-KIT</small>
                    </td>
                    <td>20 kits</td>
                    <td>25 kits</td>
                    <td>
                      <Badge tone="green">Covered</Badge>
                    </td>
                  </tr>
                )}
                {visibleRequirements.includes("SO-26043") && (
                  <tr
                    className="row-link"
                    onClick={() => openRequirement("SO-26043", "requirements")}
                  >
                    <td>
                      <b>SO-26043</b>
                      <small>Customer C · Cushions</small>
                    </td>
                    <td>10 cushions</td>
                    <td>24 Nov</td>
                    <td>
                      5 m / unit<small>MAT-FABRIC</small>
                    </td>
                    <td>50 metres</td>
                    <td>
                      55 metres<small>Depends on 20 m incoming · 21 Nov</small>
                    </td>
                    <td>
                      <Badge tone="amber">Incoming dependency</Badge>
                    </td>
                  </tr>
                )}
                {visibleRequirements.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <Empty
                        title="No material requirements match"
                        body="No order has this coverage state and search combination."
                        action={
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setSearch("");
                              setFilter("All");
                            }}
                          >
                            Clear filters
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Requirements()}
    </div>
  );
}
