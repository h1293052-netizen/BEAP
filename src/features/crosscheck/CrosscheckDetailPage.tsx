import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { documents, issues } from "../demo/data";
import { nearMissKind } from "../../domain/sku";
import { viInterface } from "../../i18n/viInterface";
import { PageHeader } from "../shared/PageHeader";
import { useDemo, useRouteSelection } from "../demo/DemoStore";

/** The prototype's CrosscheckDetail view, moved unchanged onto the demo store. */
export function CrosscheckDetailPage() {
  const {
    scenario,
    setModal,
    resolved,
    resolutionRecords,
    decisionNote,
    approval,
    setApproval,
    role,
    setIssueId,
    activeDocumentIds,
    missingDocument,
    extractionConfirmed,
    activeIssues,
    resolvedCount,
    openIssueCount,
    allResolved,
    hasAllDocuments,
    hasMatchedOrder,
    hasOpenClarifications,
    shipmentReady,
    canApproveDoc,
    notify,
    log,
    success,
    navigate,
    openIssue,
    issueStatusLabel,
    nearMissText,
    openOrderHistory,
    businessAction,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);
  useRouteSelection("issueId", (id) => issues.some((issue) => issue.id === id), setIssueId);

  const CrosscheckDetail = () => {
    if (scenario === "Unmatched document set") {
      return (
        <>
          <PageHeader />
          <Empty
            title="No matching order"
            body="No matching order found. PL-1099 refers to SO-1099, which isn't in Koda's order records, so it can't be checked yet."
            action={<Button onClick={() => navigate("crosscheck")}>Back to cross-check</Button>}
            icon="alert"
          />
        </>
      );
    }
    const missingDocumentMessage = missingDocument
      ? lang === "vi"
        ? `Chưa nhận được ${(
            viInterface[missingDocument.type] || missingDocument.type
          ).toLowerCase()} ${missingDocument.id}. Hãy thêm chứng từ này trước khi gửi phê duyệt.`
        : `${missingDocument.type} ${missingDocument.id} has not been received. Add it before submitting for approval.`
      : "";
    return (
      <>
        <PageHeader
          actions={
            <>
              <Button variant="secondary" onClick={() => openOrderHistory("SO-1024")}>
                View history
              </Button>
              {canApproveDoc && role !== "Mr Lim" && (
                <Button variant="danger" onClick={() => setModal("cancel")}>
                  Cancel record
                </Button>
              )}
            </>
          }
        />
        {approval === "cancelled" && (
          <div className="alert error">
            <Icon name="alert" />
            <div>
              <b>Record cancelled</b>
              <p>Further submission is unavailable. The record and its history remain visible.</p>
            </div>
          </div>
        )}
        {approval === "returned" && (
          <div className="alert warning">
            <Icon name="alert" />
            <div>
              <b>Returned by Mr Lim for review</b>
              <p>{decisionNote || "Additional evidence required."}</p>
            </div>
          </div>
        )}
        {missingDocument && (
          <div className="alert error missing-document-alert">
            <Icon name="alert" />
            <div>
              <b>{missingDocumentMessage}</b>
            </div>
            <Button onClick={() => navigate("upload")}>Add missing document</Button>
          </div>
        )}
        <div className="summary-strip">
          <div>
            <span>Reference</span>
            <b>SO-1024</b>
          </div>
          <div>
            <span>Documents checked</span>
            <b>{activeDocumentIds.length} of 4</b>
          </div>
          <div>
            <span>Differences</span>
            <b>{scenario === "No issues" ? 0 : activeIssues.length}</b>
          </div>
          <div>
            <span>Resolved</span>
            <b>{scenario === "No issues" ? 0 : resolvedCount}</b>
          </div>
          <div>
            <span>Unresolved</span>
            <b>{scenario === "No issues" ? 0 : openIssueCount}</b>
          </div>
        </div>
        <Card>
          <div className="section-head">
            <div>
              <h3>Field comparison</h3>
              <p>
                Original source values are preserved. Effective values appear only after verified
                resolution.
              </p>
            </div>
            <Badge tone={allResolved ? "green" : "amber"}>
              {allResolved
                ? "All resolved"
                : lang === "vi"
                  ? `${openIssueCount} chưa xử lý`
                  : `${openIssueCount} unresolved`}
            </Badge>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Order reference</th>
                  {documents.map((document) => (
                    <th key={document.id}>
                      {document.id}
                      {!activeDocumentIds.includes(document.id) && (
                        <Badge tone="red">Not received</Badge>
                      )}
                    </th>
                  ))}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {["qty", "sku", "destination"]
                  .map((id) => issues.find((item) => item.id === id)!)
                  .map((issue) => {
                    const issueActive = activeIssues.some((item) => item.id === issue.id);
                    const nearMiss = nearMissKind(issue.field, issue.observed, issue.expected);
                    const record = resolutionRecords[issue.id];
                    return (
                      <tr key={issue.id}>
                        <td>
                          <b>{issue.field}</b>
                        </td>
                        <td>{issue.expected}</td>
                        {documents.map((document) => {
                          if (!activeDocumentIds.includes(document.id))
                            return <td key={document.id}>—</td>;
                          if (document.id !== issue.doc)
                            return <td key={document.id}>{issue.expected}</td>;
                          return (
                            <td key={document.id} className="mismatch">
                              {issue.observed}
                              {nearMiss && (
                                <div style={{ marginTop: 4 }} title={nearMissText(issue)}>
                                  <Badge tone="amber">Possible typo</Badge>
                                </div>
                              )}
                              {record && (
                                <small>
                                  {record.accepted
                                    ? lang === "vi"
                                      ? "Chấp nhận nguyên trạng"
                                      : "Accepted as is"
                                    : `${lang === "vi" ? "Giá trị hiệu lực" : "Effective"}: ${record.effective}`}
                                </small>
                              )}
                            </td>
                          );
                        })}
                        <td>
                          {!issueActive ? (
                            <Badge tone="green">Match</Badge>
                          ) : role === "Mr Lim" ? (
                            <Badge tone={resolved[issue.id] ? "green" : "amber"}>
                              {issueStatusLabel(issue.id)}
                            </Badge>
                          ) : (
                            <button
                              className={`badge ${resolved[issue.id] ? "green" : "amber"}`}
                              onClick={() => openIssue(issue.id)}
                            >
                              <span className="badge-dot" />
                              {issueStatusLabel(issue.id)}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                <tr>
                  <td>
                    <b>Amount</b>
                  </td>
                  <td>USD 54,000</td>
                  <td>{missingDocument?.id === "CI-1024" ? "—" : "USD 54,000"}</td>
                  <td>{missingDocument?.id === "PL-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "BL-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "DN-1024" ? "—" : "N/A"}</td>
                  <td>
                    <Badge tone="green">Match</Badge>
                  </td>
                </tr>
                <tr>
                  <td>
                    <b>Cartons</b>
                  </td>
                  <td>60</td>
                  <td>{missingDocument?.id === "CI-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "PL-1024" ? "—" : "60"}</td>
                  <td>{missingDocument?.id === "BL-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "DN-1024" ? "—" : "N/A"}</td>
                  <td>
                    <Badge tone="green">Match</Badge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
        {role !== "Mr Lim" && (
          <div className="action-footer">
            <div>
              {!hasAllDocuments ? (
                businessAction("All four source documents are required before submission.")
              ) : !hasMatchedOrder ? (
                businessAction("Match an existing order reference before submission.")
              ) : !extractionConfirmed ? (
                businessAction("Confirm all required extraction checks before submission.")
              ) : hasOpenClarifications ? (
                businessAction(
                  "Waiting for a reply to a clarification email. Resolve that difference before submitting.",
                )
              ) : !allResolved && scenario !== "No issues" ? (
                businessAction(
                  lang === "vi"
                    ? `Còn ${openIssueCount} khác biệt cần được xử lý đã xác minh.`
                    : `${openIssueCount} differences still need verified resolutions.`,
                )
              ) : role !== "Grace" ? (
                businessAction("Switch to Grace, the document maker, to submit this review.")
              ) : approval === "pending" ? (
                businessAction(
                  "Already submitted once. Next action: Mr Lim reviews the approval queue.",
                )
              ) : (
                <div className="success-inline">
                  <Icon name="check" /> Ready for independent approval
                </div>
              )}
            </div>
            <Button
              disabled={
                !shipmentReady ||
                role !== "Grace" ||
                approval === "pending" ||
                approval === "approved"
              }
              onClick={() => {
                if (approval === "pending" || approval === "approved") return;
                setApproval("pending");
                log(
                  "Submitted document set for approval",
                  "SO-1024",
                  "AI Document Checking",
                  "approval-detail",
                  { reason: "All required extraction and differences reviewed" },
                );
                notify(
                  "Document set submitted by Grace",
                  "SO-1024",
                  "AI Document Checking",
                  "approval-detail",
                );
                navigate("crosscheck-detail");
                success("Submitted to Mr Lim for independent review");
              }}
            >
              {approval === "pending" ? "Pending approval" : "Submit for approval"}
            </Button>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {CrosscheckDetail()}
    </div>
  );
}
