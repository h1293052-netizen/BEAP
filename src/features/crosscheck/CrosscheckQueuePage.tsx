import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { Searchbar } from "../shared/Searchbar";
import { useDemo } from "../demo/DemoStore";

/** The prototype's CrosscheckQueue view, moved unchanged onto the demo store. */
export function CrosscheckQueuePage() {
  const {
    scenario,
    search,
    setSearch,
    filter,
    setFilter,
    approval,
    sentToCrosscheck,
    activeDocumentIds,
    missingDocument,
    openIssueCount,
    hasMatchedOrder,
    shipmentReady,
    navigate,
    reset,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const CrosscheckQueue = () => {
    const crosscheckStatus = !hasMatchedOrder
      ? scenario === "Unmatched document set"
        ? "No matching order"
        : "Unmatched"
      : approval === "approved"
        ? "Approved"
        : approval === "pending"
          ? "Pending approval"
          : shipmentReady
            ? "Ready to submit"
            : "Under review";
    const matchesCrosscheck =
      (filter === "All" || filter === crosscheckStatus) &&
      (scenario === "Unmatched document set" ? "SO-1099 PL-1099" : "SO-1024 Customer A")
        .toLowerCase()
        .includes(search.toLowerCase());
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search order or customer..."
          options={[
            "All",
            "Under review",
            "Ready to submit",
            "Pending approval",
            "Approved",
            "Unmatched",
            "No matching order",
          ]}
        />
        <Card>
          {!matchesCrosscheck ? (
            <Empty
              title="No cross-check records match"
              body="No record has this status and search combination."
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
          ) : scenario === "Unmatched document set" ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Reference</th>
                    <th>Source documents</th>
                    <th>Open issues</th>
                    <th>Latest activity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("crosscheck-detail")}>
                    <td>
                      <b>SO-1099</b>
                      <small>Order not found</small>
                    </td>
                    <td>PL-1099</td>
                    <td>1</td>
                    <td>—</td>
                    <td>18 Nov · 09:15 SGT</td>
                    <td>
                      <Badge tone="red">No matching order</Badge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : !sentToCrosscheck ? (
            <Empty
              title="No document sets sent to cross-check"
              body="SO-1024 will appear here after Grace confirms the AI extraction."
              action={<Button onClick={() => navigate("documents")}>Open documents</Button>}
            />
          ) : scenario === "No matching record" ? (
            <Empty
              title="No matching order record"
              body="SO-1024 cannot be compared until a reference is selected."
              action={<Button onClick={() => reset("Baseline")}>Restore baseline match</Button>}
            />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Reference</th>
                    <th>Source documents</th>
                    <th>Open issues</th>
                    <th>Latest activity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("crosscheck-detail")}>
                    <td>
                      <b>SO-1024</b>
                      <small>Customer A</small>
                    </td>
                    <td>Existing order record</td>
                    <td>{activeDocumentIds.length}</td>
                    <td>
                      <b>
                        {scenario === "No issues"
                          ? missingDocument
                            ? 1
                            : 0
                          : openIssueCount + (missingDocument ? 1 : 0)}
                      </b>
                    </td>
                    <td>18 Nov · 09:15 SGT</td>
                    <td>
                      <Badge tone={crosscheckStatus === "Ready to submit" ? "green" : "amber"}>
                        {crosscheckStatus}
                      </Badge>
                    </td>
                  </tr>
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
      {CrosscheckQueue()}
    </div>
  );
}
