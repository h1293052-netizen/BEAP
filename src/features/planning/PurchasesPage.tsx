import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { planningOrderBy } from "../demo/data";
import { PageHeader } from "../shared/PageHeader";
import { Searchbar } from "../shared/Searchbar";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Purchases view, moved unchanged onto the demo store. */
export function PurchasesPage() {
  const {
    search,
    setSearch,
    filter,
    setFilter,
    proposal,
    proposalQty,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Purchases = () => {
    const purchaseStatus =
      proposal === "draft"
        ? "Draft"
        : proposal === "pending"
          ? "Pending approval"
          : proposal === "supplier"
            ? "Awaiting supplier confirmation"
            : proposal === "confirmed"
              ? "Supplier confirmed"
              : "Returned";
    const matchesPurchase =
      (filter === "All" || filter === purchaseStatus) &&
      "PP-26041 MAT-OAK-PNL SO-26041".toLowerCase().includes(search.toLowerCase());
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search proposal, material or order..."
          options={[
            "All",
            "Draft",
            "Pending approval",
            "Awaiting supplier confirmation",
            "Supplier confirmed",
            "Returned",
            "Approved",
          ]}
        />
        <Card>
          {matchesPurchase ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Proposal</th>
                    <th>Material / linked demand</th>
                    <th>Quantity</th>
                    <th>Need date</th>
                    <th>Suggested order-by</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("purchase-detail")}>
                    <td>
                      <b>PP-26041</b>
                    </td>
                    <td>
                      MAT-OAK-PNL<small>SO-26041</small>
                    </td>
                    <td>{proposalQty} panels</td>
                    <td>20 Nov 2026</td>
                    <td>
                      <span className="danger-text">
                        {planningOrderBy["MAT-OAK-PNL"]} · overdue
                      </span>
                    </td>
                    <td>
                      <Badge
                        tone={
                          proposal === "confirmed"
                            ? "green"
                            : proposal === "returned"
                              ? "red"
                              : "amber"
                        }
                      >
                        {purchaseStatus}
                      </Badge>
                    </td>
                    <td>
                      <Icon name="chevron" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No purchase proposals match"
              body="No proposal has this status and search combination."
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
      {Purchases()}
    </div>
  );
}
