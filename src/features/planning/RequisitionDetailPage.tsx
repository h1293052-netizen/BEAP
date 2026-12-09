import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Field, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo, useRouteSelection } from "../demo/DemoStore";

/** The prototype's RequisitionDetail view, moved unchanged onto the demo store. */
export function RequisitionDetailPage() {
  const {
    setModal,
    wasteApproved,
    onHand,
    requisitions,
    reason,
    setReason,
    setIssueQty,
    setSelectedRequisitionId,
    available,
    activeRate,
    selectedRequisition,
    req,
    updateSelectedRequisition,
    canPlan,
    canWarehouse,
    notify,
    log,
    success,
    navigate,
    businessAction,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);
  useRouteSelection("requisitionId", (id) => requisitions.some((record) => record.id === id), setSelectedRequisitionId);

  const RequisitionDetail = () => (
    <>
      <PageHeader
        actions={
          <Button variant="secondary" onClick={() => navigate("requisitions")}>
            Back to requests
          </Button>
        }
      />
      <div className="detail-grid">
        <Card>
          <div className="section-head">
            <div>
              <h3>Material request</h3>
              <p>{selectedRequisition.id} · separate existing work order</p>
            </div>
            <Badge tone={req === "issued" ? "green" : "amber"}>
              {selectedRequisition.status === "draft"
                ? "Draft"
                : selectedRequisition.status === "submitted"
                  ? "Submitted"
                  : selectedRequisition.status === "approved"
                    ? "Approved · not issued"
                    : selectedRequisition.status === "issued"
                      ? "Issued"
                      : "Returned"}
            </Badge>
          </div>
          <div className="key-grid">
            <div>
              <span>Product</span>
              <b>
                {selectedRequisition.purpose === "Combined handwritten slips"
                  ? "Combined from handwritten slips"
                  : "10 oak tables"}
              </b>
            </div>
            <div>
              <span>Material</span>
              <b>MAT-OAK-PNL</b>
            </div>
            <div>
              <span>Approved rate</span>
              <b>
                {activeRate}% · v{wasteApproved ? 2 : 1}
              </b>
            </div>
            <div>
              <span>Requested</span>
              <b>{selectedRequisition.quantity} panels</b>
            </div>
            <div>
              <span>Available now</span>
              <b>{available} panels</b>
            </div>
            <div>
              <span>Purpose</span>
              <b>{selectedRequisition.purpose}</b>
            </div>
          </div>
          <div className="info-box">
            <b>No stock change on request or approval</b>
            <p>
              Only an explicit actual issue reduces on-hand stock. Reservations remain unchanged in
              this sample.
            </p>
          </div>
        </Card>
        <Card className="decision-card">
          <h3>Request workflow</h3>
          {selectedRequisition.status === "draft" &&
            (canPlan ? (
              <>
                <Field label="Requested quantity">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={selectedRequisition.quantity}
                    onChange={(event) =>
                      updateSelectedRequisition({ quantity: Number(event.target.value) })
                    }
                  />
                </Field>
                <Field label="Purpose">
                  <input
                    value={selectedRequisition.purpose}
                    onChange={(event) => updateSelectedRequisition({ purpose: event.target.value })}
                  />
                </Field>
                {(selectedRequisition.quantity <= 0 ||
                  !Number.isInteger(selectedRequisition.quantity) ||
                  !selectedRequisition.purpose.trim()) && (
                  <small className="validation">
                    Enter a positive whole-number quantity and a purpose.
                  </small>
                )}
                <Button
                  disabled={
                    selectedRequisition.quantity <= 0 ||
                    !Number.isInteger(selectedRequisition.quantity) ||
                    !selectedRequisition.purpose.trim()
                  }
                  onClick={() => {
                    updateSelectedRequisition({ status: "submitted" });
                    log(
                      "Submitted material requisition",
                      selectedRequisition.id,
                      "Material Planning",
                      "requisition-detail",
                      {
                        effective: `${selectedRequisition.quantity} panels`,
                        reason: selectedRequisition.purpose,
                      },
                    );
                    notify(
                      "Material requisition awaiting warehouse review",
                      selectedRequisition.id,
                      "Material Planning",
                      "requisition-detail",
                    );
                    success(`${selectedRequisition.id} submitted; stock unchanged`);
                  }}
                >
                  Submit request
                </Button>
              </>
            ) : (
              businessAction("Only Minh can submit this planning request.")
            ))}
          {selectedRequisition.status === "submitted" &&
            (canWarehouse ? (
              <>
                <Field label="Warehouse note">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Add stock check or return reason…"
                  />
                </Field>
                <Button
                  onClick={() => {
                    updateSelectedRequisition({
                      status: "approved",
                      approvedQty: selectedRequisition.quantity,
                    });
                    log(
                      "Approved material requisition",
                      selectedRequisition.id,
                      "Material Planning",
                      "requisition-detail",
                      {
                        effective: `Approved ${selectedRequisition.quantity} panels`,
                        reason: reason || "Availability checked",
                      },
                    );
                    success("Request approved; stock remains unchanged");
                  }}
                >
                  Approve request
                </Button>
                <Button
                  variant="secondary"
                  disabled={!reason.trim()}
                  onClick={() => updateSelectedRequisition({ status: "returned" })}
                >
                  Return
                </Button>
              </>
            ) : (
              businessAction("Only Lan, warehouse staff, can approve or return this request.")
            ))}
          {selectedRequisition.status === "approved" &&
            (canWarehouse ? (
              <>
                <p>
                  Approval is complete. Record the quantity physically issued as a separate action.
                </p>
                <Button
                  onClick={() => {
                    setIssueQty(
                      String(selectedRequisition.approvedQty || selectedRequisition.quantity),
                    );
                    setReason("");
                    setModal("issue");
                  }}
                >
                  Record actual issue
                </Button>
              </>
            ) : (
              businessAction("Only Lan can record the actual warehouse issue.")
            ))}
          {selectedRequisition.status === "issued" && (
            <div className="decision-result">
              <div className="success-seal">
                <Icon name="check" size={28} />
              </div>
              <h3>{selectedRequisition.issuedQty} panels issued</h3>
              <p>
                On hand {onHand} · Reserved 20 · Unreserved {available}
              </p>
              <small>This issue is complete and cannot be recorded twice.</small>
              <Button disabled>Already issued</Button>
            </div>
          )}
          {selectedRequisition.status === "returned" && (
            <>
              <p>Returned for revision: {reason}</p>
              {canPlan && (
                <Button onClick={() => updateSelectedRequisition({ status: "draft" })}>
                  Revise draft
                </Button>
              )}
            </>
          )}
        </Card>
      </div>
    </>
  );

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {RequisitionDetail()}
    </div>
  );
}
