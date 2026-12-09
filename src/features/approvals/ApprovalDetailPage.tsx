import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Field, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's ApprovalDetail view, moved unchanged onto the demo store. */
export function ApprovalDetailPage() {
  const {
    setModal,
    resolved,
    resolutionRecords,
    clarifications,
    decisionNote,
    setDecisionNote,
    approval,
    setApproval,
    reason,
    setReason,
    role,
    activeIssues,
    canApproveDoc,
    notify,
    log,
    success,
    navigate,
    openOrderHistory,
    businessAction,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const ApprovalDetail = () => (
    <>
      <PageHeader
        actions={
          <Button variant="secondary" onClick={() => openOrderHistory("SO-1024")}>
            Record history
          </Button>
        }
      />
      {approval === "approved" && (
        <div className="success-box approval-done-banner" style={{ alignItems: "center" }}>
          <Icon name="check" />
          <div style={{ flex: 1 }}>
            <b>SO-1024 approved. Document issues are cleared on the dashboard.</b>
          </div>
          <Button onClick={() => navigate("dashboard")}>Back to dashboard</Button>
        </div>
      )}
      <div className="alert info">
        <Icon name="alert" />
        <div>
          <b>Approval scope</b>
          <p>
            This reviews source-document evidence only. Approval does not create production demand,
            update inventory or release a shipment.
          </p>
        </div>
      </div>
      <div className="approval-layout">
        <Card>
          <div className="section-head">
            <div>
              <h3>Review summary</h3>
              <p>Prepared by Grace · independently reviewed by shipping head</p>
            </div>
            <Badge
              tone={approval === "approved" ? "green" : approval === "returned" ? "red" : "amber"}
            >
              {approval === "approved"
                ? "Approved"
                : approval === "returned"
                  ? "Returned"
                  : "Pending approval"}
            </Badge>
          </div>
          {activeIssues.map((i) => (
            <div className="evidence-row" key={i.id}>
              <div>
                <span>
                  {i.doc} · {i.field}
                </span>
                <b>
                  {i.observed} <span className="arrow-text">→</span>{" "}
                  {resolutionRecords[i.id]
                    ? resolutionRecords[i.id].accepted
                      ? lang === "vi"
                        ? `${resolutionRecords[i.id].effective} (chấp nhận nguyên trạng)`
                        : `${resolutionRecords[i.id].effective} (accepted as is)`
                      : resolutionRecords[i.id].effective
                    : lang === "vi"
                      ? "Chưa xử lý"
                      : "Not resolved"}
                </b>
                <p>
                  {resolutionRecords[i.id]
                    ? `${resolutionRecords[i.id].reason} · ${resolutionRecords[i.id].evidence}`
                    : clarifications[i.id]
                      ? lang === "vi"
                        ? "Đang chờ phản hồi email làm rõ"
                        : "Waiting for reply to clarification email"
                      : lang === "vi"
                        ? "Chưa có cách xử lý đã xác minh"
                        : "No verified resolution recorded"}
                </p>
              </div>
              <div style={{ alignSelf: "center", flexShrink: 0 }}>
                <Badge tone={resolved[i.id] ? "green" : "amber"}>
                  {resolved[i.id]
                    ? resolutionRecords[i.id]?.accepted
                      ? "Accepted"
                      : "Evidence checked"
                    : clarifications[i.id]
                      ? "Waiting for reply"
                      : "Needs review"}
                </Badge>
              </div>
            </div>
          ))}
        </Card>
        <Card className="decision-card">
          <h3>Decision</h3>
          {approval === "approved" ? (
            <div className="decision-result">
              <div className="success-seal">
                <Icon name="check" size={28} />
              </div>
              <h3>Approved</h3>
              <p>Mr Lim · 18 Nov 2026, 10:32 SGT</p>
              {decisionNote && (
                <small>
                  {(lang === "vi" ? "Ghi chú rà soát: " : "Review note: ") + decisionNote}
                </small>
              )}
              <small>Verified corrections supported by the attached evidence.</small>
            </div>
          ) : approval === "returned" ? (
            <div className="decision-result">
              <div className="error-seal">
                <Icon name="alert" size={26} />
              </div>
              <h3>Returned for review</h3>
              <p>{decisionNote || "Additional evidence required."}</p>
              <Button onClick={() => navigate("crosscheck-detail")}>Return to cross-check</Button>
            </div>
          ) : canApproveDoc ? (
            <>
              <p>Review originals, effective values and reasons before deciding.</p>
              <Field label="Review note">
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Add a review note…"
                />
              </Field>
              {!reason.trim() && <small className="validation">Add a short review note.</small>}
              <div className="button-stack">
                <Button
                  disabled={!reason.trim()}
                  onClick={() => {
                    setApproval("approved");
                    setDecisionNote(reason.trim());
                    log(
                      "Approved shipping document set",
                      "SO-1024",
                      "AI Document Checking",
                      "approval-detail",
                      { reason },
                    );
                    notify(
                      "Document set approved by Mr Lim",
                      "SO-1024",
                      "AI Document Checking",
                      "approval-detail",
                    );
                    success("SO-1024 document set approved");
                  }}
                >
                  Approve document set
                </Button>
                <Button
                  variant="secondary"
                  disabled={!reason.trim()}
                  onClick={() => setModal("return-doc")}
                >
                  Return for review
                </Button>
              </div>
            </>
          ) : (
            businessAction(
              `Only Mr Lim, the shipping head, can approve this document set. Current role: ${role}.`,
            )
          )}
        </Card>
      </div>
    </>
  );

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {ApprovalDetail()}
    </div>
  );
}
