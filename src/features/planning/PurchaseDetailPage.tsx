import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Field, Icon } from "../../ui";
import { planningLeadTimes, planningOrderBy } from "../demo/data";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's PurchaseDetail view, moved unchanged onto the demo store. */
export function PurchaseDetailPage() {
  const {
    setModal,
    onHand,
    proposal,
    setProposal,
    proposalQty,
    setProposalQty,
    reason,
    setReason,
    available,
    supplierSupply,
    gap,
    proposalQuantityValid,
    canPlan,
    canApprovePlan,
    notify,
    log,
    success,
    navigate,
    businessAction,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const PurchaseDetail = () => {
    const gapAfterProposal = Math.max(0, gap - (proposalQuantityValid ? proposalQty : 0));
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("purchases")}>
              Back to suggestions
            </Button>
          }
        />
        <div className="alert error">
          <Icon name="clock" />
          <div>
            <b>Overdue — expedite or confirm an earlier supply date</b>
            <p>
              With a {planningLeadTimes["MAT-OAK-PNL"]}-day lead time, the suggested order-by date
              was {planningOrderBy["MAT-OAK-PNL"]}. A normal order placed today cannot arrive by 20
              Nov.
            </p>
          </div>
        </div>
        <div className="detail-grid">
          <Card>
            <div className="section-head">
              <div>
                <h3>Proposal summary</h3>
                <p>Internal sample proposal · no real PO action</p>
              </div>
              <Badge tone={proposal === "confirmed" ? "green" : "amber"}>
                {proposal === "draft"
                  ? "Draft"
                  : proposal === "pending"
                    ? "Pending approval"
                    : proposal === "supplier"
                      ? "Awaiting supplier confirmation"
                      : proposal === "confirmed"
                        ? "Supplier confirmed"
                        : "Returned"}
              </Badge>
            </div>
            <div className="key-grid">
              <div>
                <span>Material</span>
                <b>MAT-OAK-PNL</b>
              </div>
              <div>
                <span>Proposal quantity</span>
                <input
                  className="inline-quantity-input"
                  type="number"
                  min="1"
                  max="98"
                  step="1"
                  value={proposalQty}
                  disabled={proposal !== "draft"}
                  onChange={(event) => setProposalQty(Number(event.target.value))}
                />
                {proposalQty > 98 && (
                  <small className="validation">
                    Can't order more than the orders need (98 panels).
                  </small>
                )}
                {proposalQty < 1 && <small className="validation">Enter at least 1 panel.</small>}
              </div>
              <div>
                <span>Need date</span>
                <b>20 Nov 2026</b>
              </div>
              <div>
                <span>Order-by</span>
                <b className="danger-text">{planningOrderBy["MAT-OAK-PNL"]}</b>
              </div>
              <div>
                <span>On hand</span>
                <b>{onHand} panels</b>
              </div>
              <div>
                <span>Unreserved</span>
                <b>{available} panels</b>
              </div>
              <div>
                <span>Planned supply by date</span>
                <b>{supplierSupply} panels</b>
              </div>
              <div>
                <span>Gap after proposal</span>
                <b>{gapAfterProposal} panels</b>
              </div>
            </div>
            <div className="info-box">
              <b>Late incoming kept separate</b>
              <p>30 panels confirmed for 25 Nov are visible in stock but excluded here.</p>
            </div>
          </Card>
          <Card className="decision-card">
            <h3>Proposal actions</h3>
            {proposal === "draft" &&
              (canPlan ? (
                <>
                  <p>Submit the current {proposalQty}-panel gap for supervisor review.</p>
                  <Button
                    disabled={!proposalQuantityValid}
                    onClick={() => {
                      setProposal("pending");
                      log(
                        "Submitted purchase proposal",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                        {
                          effective: `${proposalQty} panels`,
                          reason: "Current uncovered requirement",
                        },
                      );
                      notify(
                        "Purchase proposal awaiting approval",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                      );
                      success("Proposal submitted to Mai");
                    }}
                  >
                    Submit for approval
                  </Button>
                </>
              ) : (
                businessAction("Only Minh, the production planner, can submit this proposal.")
              ))}
            {proposal === "pending" &&
              (canApprovePlan ? (
                <>
                  <Field label="Approval note">
                    <textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Why is this internal proposal appropriate?"
                    />
                  </Field>
                  <Button
                    disabled={!reason.trim()}
                    onClick={() => {
                      setProposal("supplier");
                      log(
                        "Approved internal purchase proposal",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                        { effective: `${proposalQty} panels`, reason },
                      );
                      notify(
                        "Internally approved; supplier confirmation needed",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                      );
                      success("Approved internally; no stock was changed");
                    }}
                  >
                    Approve proposal
                  </Button>
                  <Button variant="secondary" onClick={() => setModal("return-purchase")}>
                    Return
                  </Button>
                </>
              ) : (
                businessAction("Only Mai, the planning supervisor, can approve this proposal.")
              ))}
            {proposal === "supplier" &&
              (canPlan ? (
                <>
                  <p>
                    Internal approval does not count as incoming supply. Record the explicit
                    supplier confirmation for this demo.
                  </p>
                  <Button onClick={() => setModal("supplier")}>Record supplier confirmation</Button>
                </>
              ) : (
                businessAction("Minh records the supplier confirmation after internal approval.")
              ))}
            {proposal === "confirmed" && (
              <div className="decision-result">
                <div className="success-seal">
                  <Icon name="check" size={28} />
                </div>
                <h3>Supplier confirmation recorded</h3>
                <p>{proposalQty} panels · 19 Nov 2026</p>
                <small>
                  Counts as planned supply by need date. On-hand stock remains {onHand}.
                </small>
              </div>
            )}
            {proposal === "returned" && (
              <>
                <p>Returned by Mai: {reason}</p>
                {canPlan && <Button onClick={() => setProposal("draft")}>Revise draft</Button>}
              </>
            )}
          </Card>
        </div>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {PurchaseDetail()}
    </div>
  );
}
