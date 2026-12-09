import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { Searchbar } from "../shared/Searchbar";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Stock view, moved unchanged onto the demo store. */
export function StockPage() {
  const {
    scenario,
    setModal,
    search,
    setSearch,
    filter,
    setFilter,
    setSelectedMaterial,
    onHand,
    available,
    gap,
    freshness,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Stock = () => {
    const rows = [
      {
        id: "MAT-OAK-PNL",
        description: "Oak panel",
        onHand,
        reserved: 20,
        available,
        incoming: "30 panels · 25 Nov",
        unit: "panels",
        shortage: gap > 0,
        stale: scenario === "Stale stock",
      },
      {
        id: "MAT-STEEL-KIT",
        description: "Steel chair kit",
        onHand: 25,
        reserved: 0,
        available: 25,
        incoming: "None",
        unit: "kits",
        shortage: false,
        stale: false,
      },
      {
        id: "MAT-FABRIC",
        description: "Upholstery fabric",
        onHand: 35,
        reserved: 0,
        available: 35,
        incoming: "20 m · 21 Nov",
        unit: "metres",
        shortage: false,
        stale: false,
      },
    ];
    const activeFilter = filter === "All" ? "All materials" : filter;
    const filteredRows = rows.filter((row) => {
      const matchesSearch = `${row.id} ${row.description}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesFilter =
        activeFilter === "All materials" ||
        (activeFilter === "Shortage" && row.shortage) ||
        (activeFilter === "No shortage" && !row.shortage) ||
        (activeFilter === "Stale data" && row.stale);
      return matchesSearch && matchesFilter;
    });
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search material or description..."
          options={["All materials", "Shortage", "No shortage", "Stale data"]}
          allLabel="All materials"
        />
        <div className="units-note">
          <Icon name="alert" size={15} />
          Balances remain in their native units; panels, kits and metres are never totalled
          together.
        </div>
        <Card>
          {filteredRows.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>On hand</th>
                    <th>Reserved</th>
                    <th>Unreserved available</th>
                    <th>Incoming</th>
                    <th>Freshness</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => {
                    const sourceIndex = rows.findIndex((item) => item.id === row.id);
                    return (
                      <tr
                        className="row-link"
                        key={row.id}
                        onClick={() => {
                          setSelectedMaterial(row.id);
                          setModal("stock");
                        }}
                      >
                        <td>
                          <b>{row.id}</b>
                          <small>{row.description}</small>
                        </td>
                        <td>
                          {row.onHand} {row.unit}
                        </td>
                        <td>
                          {row.reserved} {row.unit}
                        </td>
                        <td>
                          <b>
                            {row.available} {row.unit}
                          </b>
                        </td>
                        <td>
                          {row.incoming}
                          {sourceIndex === 0 && <small>Too late for SO-26041</small>}
                          {sourceIndex === 2 && <small>Confirmed before cushion due date</small>}
                        </td>
                        <td>
                          <Badge tone={row.stale ? "amber" : "green"}>
                            {sourceIndex === 0 ? freshness : "18 Nov · current"}
                          </Badge>
                        </td>
                        <td>
                          <Icon name="chevron" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No materials match these filters"
              body="Adjust the material search or clear the stock-status filter."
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
          )}
        </Card>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Stock()}
    </div>
  );
}
