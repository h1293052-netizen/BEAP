import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { type RequisitionRecord } from "../demo/data";
import { PageHeader } from "../shared/PageHeader";
import { Searchbar } from "../shared/Searchbar";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Requisitions view, moved unchanged onto the demo store. */
export function RequisitionsPage() {
  const {
    setModal,
    search,
    setSearch,
    filter,
    setFilter,
    requisitions,
    setReason,
    setIssueQty,
    setSelectedRequisitionId,
    createNewRequisition,
    canPlan,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Requisitions = () => {
    const statusLabel = (status: RequisitionRecord["status"]) =>
      status === "draft"
        ? "Draft"
        : status === "submitted"
          ? "Submitted"
          : status === "approved"
            ? "Approved"
            : status === "issued"
              ? "Issued"
              : "Returned";
    const visibleRequisitions = requisitions.filter(
      (record) =>
        (filter === "All" || filter === statusLabel(record.status)) &&
        `${record.id} ${record.workOrder} ${record.material}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
    return (
      <>
        <PageHeader
          actions={
            canPlan ? (
              <div className="header-action-group">
                <Button variant="secondary" onClick={() => setModal("scan-slips")}>
                  Scan handwritten slips
                </Button>
                <Button icon="plus" onClick={createNewRequisition}>
                  New request
                </Button>
              </div>
            ) : undefined
          }
        />
        <Searchbar
          placeholder="Search requisition or work order..."
          options={["All", "Draft", "Submitted", "Approved", "Issued", "Returned"]}
        />
        <Card>
          {visibleRequisitions.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Work order</th>
                    <th>Material</th>
                    <th>Requested</th>
                    <th>Approved</th>
                    <th>Issued</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRequisitions.map((record) => (
                    <tr
                      className="row-link"
                      key={record.id}
                      onClick={() => {
                        setSelectedRequisitionId(record.id);
                        setIssueQty(String(record.quantity));
                        setReason("");
                        navigate("requisition-detail");
                      }}
                    >
                      <td>
                        <b>{record.id}</b>
                      </td>
                      <td>
                        {record.workOrder}
                        <small>Separate existing work order</small>
                      </td>
                      <td>{record.material}</td>
                      <td>{record.quantity} panels</td>
                      <td>{record.approvedQty ?? "—"}</td>
                      <td>{record.issuedQty ?? "—"}</td>
                      <td>
                        <Badge
                          tone={
                            record.status === "issued"
                              ? "green"
                              : record.status === "returned"
                                ? "red"
                                : "amber"
                          }
                        >
                          {record.status === "approved"
                            ? "Approved · not issued"
                            : statusLabel(record.status)}
                        </Badge>
                      </td>
                      <td>
                        <Icon name="chevron" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No material requisitions match"
              body="No request has this status and search combination."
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
      {Requisitions()}
    </div>
  );
}
