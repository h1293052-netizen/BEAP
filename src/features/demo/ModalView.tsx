import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Field, Icon } from "../../ui";
import { clarificationRecipients, issues, type RequisitionRecord } from "./data";
import { DemoControls, ResetConfirm } from "./DemoControls";
import { useDemo } from "./DemoStore";

/** The prototype's ModalView view, moved unchanged onto the demo store. */
export function ModalView() {
  const {
    modal,
    setModal,
    setClarifications,
    issueId,
    verifiedValue,
    setVerifiedValue,
    evidenceNote,
    setEvidenceNote,
    showIssueOriginal,
    setShowIssueOriginal,
    resolveMode,
    setResolveMode,
    clarifyTo,
    setClarifyTo,
    clarifySubject,
    setClarifySubject,
    clarifyBody,
    setClarifyBody,
    setDecisionNote,
    lastCounted,
    setLastCounted,
    selectedMaterial,
    setApproval,
    onHand,
    setOnHand,
    proposal,
    setProposal,
    proposalQty,
    setProposalQty,
    requisitions,
    setRequisitions,
    handwrittenSlips,
    setHandwrittenSlips,
    reason,
    setReason,
    count,
    setCount,
    issueQty,
    setIssueQty,
    usageInputDraft,
    setUsageInputDraft,
    usageNetDraft,
    setUsageNetDraft,
    usageRecords,
    setUsageRecords,
    role,
    setSelectedRequisitionId,
    available,
    gross,
    usageTotals,
    freshness,
    selectedRequisition,
    updateSelectedRequisition,
    canWarehouse,
    notify,
    log,
    success,
    navigate,
    resetDemo,
    resolveIssue,
    nearMissText,
    acceptIssue,
    copyClarificationEmail,
    markClarificationSent,
    businessAction,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const ModalContent = () => {
    if (!modal) return null;
    const current = issues.find((i) => i.id === issueId)!;
    const materialDetail =
      selectedMaterial === "MAT-STEEL-KIT"
        ? {
            id: "MAT-STEEL-KIT",
            name: "Steel chair kit",
            onHand: 25,
            reserved: 0,
            available: 25,
            unit: "kits",
            incoming: "None",
            freshness: "18 Nov · current",
            movement: "Receipt · 15 Nov",
          }
        : selectedMaterial === "MAT-FABRIC"
          ? {
              id: "MAT-FABRIC",
              name: "Upholstery fabric",
              onHand: 35,
              reserved: 0,
              available: 35,
              unit: "m",
              incoming: "20 m · 21 Nov",
              freshness: "18 Nov · current",
              movement: "Issue · 17 Nov",
            }
          : {
              id: "MAT-OAK-PNL",
              name: "Oak panel",
              onHand,
              reserved: 20,
              available,
              unit: "panels",
              incoming: "30 panels · 25 Nov",
              freshness,
              movement: "Receipt · 12 Nov",
            };
    const readableSlips = handwrittenSlips.filter(
      (slip) =>
        !slip.unreadable &&
        slip.workOrder.trim() &&
        slip.material === "MAT-OAK-PNL" &&
        Number(slip.quantity) > 0,
    );
    const combinedSlipQuantity = readableSlips.reduce(
      (total, slip) => total + Number(slip.quantity),
      0,
    );
    const slipHasInvalidField = handwrittenSlips.some(
      (slip) =>
        !slip.unreadable &&
        (!slip.workOrder.trim() ||
          !(Number(slip.quantity) >= 1) ||
          !Number.isInteger(Number(slip.quantity))),
    );
    const close = () => {
      setModal(null);
      setReason("");
      setVerifiedValue("");
      setEvidenceNote("");
    };
    return (
      <div
        className="modal-backdrop"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div
          className={`modal ${modal === "demo" ? "demo-modal" : ""} ${modal === "scan-slips" ? "scan-slips-modal" : ""}`}
        >
          <div className="modal-head">
            <div>
              <h2>
                {modal === "demo"
                  ? "Demo controls"
                  : modal === "reset"
                    ? "Reset sample data"
                    : modal === "stock"
                      ? `${materialDetail.id} stock detail`
                      : modal === "resolve"
                        ? "Resolve source difference"
                        : modal === "cancel"
                          ? "Cancel document record"
                          : modal === "usage"
                            ? "Record sample usage"
                            : modal === "issue"
                              ? "Record actual issue"
                              : modal === "scan-slips"
                                ? "Scan handwritten slips"
                                : modal === "supplier"
                                  ? "Record supplier confirmation"
                                  : modal.includes("return")
                                    ? "Return for review"
                                    : "Confirm action"}
              </h2>
              {modal === "demo" && <p>Load a coherent sample state.</p>}
            </div>
            <button className="icon-btn" onClick={close}>
              <Icon name="close" />
            </button>
          </div>
          <div className="modal-body">
            {modal === "demo" && <DemoControls />}
            {modal === "reset" && <ResetConfirm />}
            {modal === "scan-slips" && (
              <>
                <div className="info-box">
                  <b>AI-read fields require review</b>
                  <p>Check and edit each readable field before creating the combined draft.</p>
                </div>
                <div className="slip-review-list">
                  {handwrittenSlips.map((slip, index) => (
                    <div className="slip-review-card" key={slip.id}>
                      <div className="section-head">
                        <div>
                          <span className="eyebrow">Sample slip {index + 1}</span>
                          <b>{slip.id}</b>
                        </div>
                        <Badge tone={slip.confidence >= 80 ? "green" : "red"}>
                          {slip.confidence}% confidence
                        </Badge>
                      </div>
                      <div
                        className="slip-photo"
                        data-preserve-language
                        title="Photo of the handwritten slip"
                        style={{
                          fontFamily: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
                          background: "#fffdf3",
                          border: "1px dashed #d8cda8",
                          borderRadius: 6,
                          padding: "8px 12px",
                          margin: "8px 0",
                          fontSize: 14,
                          lineHeight: 1.5,
                          color: "#3b3b3b",
                          transform: "rotate(-0.6deg)",
                          filter: slip.unreadable ? "blur(1.8px)" : "none",
                        }}
                      >
                        {slip.id === "SLIP-01"
                          ? "Lệnh SX: WO-26010 · Tấm gỗ sồi · SL: 30"
                          : slip.id === "SLIP-02"
                            ? "Lệnh SX: WO-26015 · Tấm gỗ sồi · SL: 20"
                            : "Lệnh SX: WO-26?? · gỗ s?i · SL: ?"}
                      </div>
                      {slip.unreadable ? (
                        <div className="alert error">
                          <Icon name="alert" />
                          <div>
                            <b>Slip unreadable. Retake the photo or type it in.</b>
                            <div className="inline-actions">
                              <Button
                                variant="secondary"
                                onClick={() => success("Ready for a clearer sample photo")}
                              >
                                Retake photo
                              </Button>
                              <Button
                                variant="secondary"
                                onClick={() =>
                                  setHandwrittenSlips((slips) =>
                                    slips.map((item) =>
                                      item.id === slip.id ? { ...item, unreadable: false } : item,
                                    ),
                                  )
                                }
                              >
                                Type it in
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="slip-fields">
                          <Field label="Work order">
                            <input
                              value={slip.workOrder}
                              onChange={(event) =>
                                setHandwrittenSlips((slips) =>
                                  slips.map((item) =>
                                    item.id === slip.id
                                      ? { ...item, workOrder: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </Field>
                          <Field label="Material">
                            <input
                              value={slip.material}
                              onChange={(event) =>
                                setHandwrittenSlips((slips) =>
                                  slips.map((item) =>
                                    item.id === slip.id
                                      ? { ...item, material: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </Field>
                          <Field label="Quantity">
                            <input
                              type="number"
                              min="1"
                              value={slip.quantity}
                              onChange={(event) =>
                                setHandwrittenSlips((slips) =>
                                  slips.map((item) =>
                                    item.id === slip.id
                                      ? {
                                          ...item,
                                          quantity: event.target.value
                                            ? Number(event.target.value)
                                            : "",
                                        }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </Field>
                          {(!slip.workOrder.trim() ||
                            !(Number(slip.quantity) >= 1) ||
                            !Number.isInteger(Number(slip.quantity))) && (
                            <small className="validation" style={{ gridColumn: "1 / -1" }}>
                              Enter the work order and a whole-number quantity of 1 or more before
                              creating the request.
                            </small>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="combined-request-line">
                  <span>Combined request</span>
                  <b>
                    MAT-OAK-PNL · {combinedSlipQuantity} panels ·{" "}
                    {readableSlips.map((slip) => slip.workOrder).join(" + ")}
                  </b>
                  <small>Creates one Draft; source slips remain listed above.</small>
                </div>
              </>
            )}
            {modal === "stock" && (
              <>
                <div className="material-detail-name">
                  <span>{materialDetail.id}</span>
                  <b>{materialDetail.name}</b>
                </div>
                <div className="balance-box">
                  <div>
                    <span>On hand</span>
                    <b>
                      {materialDetail.onHand} {materialDetail.unit}
                    </b>
                  </div>
                  <span>−</span>
                  <div>
                    <span>Reserved</span>
                    <b>
                      {materialDetail.reserved} {materialDetail.unit}
                    </b>
                  </div>
                  <span>=</span>
                  <div>
                    <span>Unreserved</span>
                    <b>
                      {materialDetail.available} {materialDetail.unit}
                    </b>
                  </div>
                </div>
                <div className="key-grid">
                  <div>
                    <span>Incoming</span>
                    <b>{materialDetail.incoming}</b>
                  </div>
                  <div>
                    <span>Freshness</span>
                    <b>{materialDetail.freshness}</b>
                  </div>
                  <div>
                    <span>Last counted</span>
                    <b>
                      {selectedMaterial === "MAT-OAK-PNL"
                        ? lastCounted
                        : "Lan · 17 Nov · 16:00 SGT"}
                    </b>
                  </div>
                  <div>
                    <span>Reservation</span>
                    <b>
                      {materialDetail.reserved} {materialDetail.unit} · other work
                    </b>
                  </div>
                  <div>
                    <span>Last movement</span>
                    <b>{materialDetail.movement}</b>
                  </div>
                </div>
                {canWarehouse && selectedMaterial === "MAT-OAK-PNL" ? (
                  <>
                    <Field label="Counted on-hand quantity">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={count}
                        onChange={(e) => setCount(e.target.value)}
                      />
                    </Field>
                    {(count.trim() === "" ||
                      Number(count) < 0 ||
                      !Number.isInteger(Number(count))) && (
                      <small className="validation">
                        Enter the counted quantity as a whole number, 0 or more.
                      </small>
                    )}
                    {count.trim() !== "" &&
                      Number(count) >= 0 &&
                      Number.isInteger(Number(count)) &&
                      Math.abs(Number(count) - onHand) >
                        Math.round(usageTotals.input / Math.max(1, usageRecords.length)) && (
                        <div className="alert warning count-check-alert">
                          <Icon name="alert" />
                          <div>
                            <b>This count looks very different</b>
                            <p>
                              {lang === "vi"
                                ? `Số đếm ${count} tấm lệch ${Math.abs(Number(count) - onHand)} tấm so với ${onHand} tấm trong hệ thống. Mỗi mẻ gần đây chỉ dùng khoảng ${Math.round(usageTotals.input / Math.max(1, usageRecords.length))} tấm, nên mức lệch này là bất thường. Hãy đếm lại hoặc ghi rõ lý do.`
                                : `Your count of ${count} panels is ${Math.abs(Number(count) - onHand)} away from the ${onHand} on record. Recent batches used about ${Math.round(usageTotals.input / Math.max(1, usageRecords.length))} panels each, so a gap this big is unusual. Recount, or explain the difference in the reason.`}
                            </p>
                          </div>
                        </div>
                      )}
                    <Field label="Reason (required)">
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g. Verified physical count after aisle check"
                      />
                    </Field>
                  </>
                ) : selectedMaterial === "MAT-OAK-PNL" ? (
                  businessAction("Only Lan, warehouse staff, can record a verified physical count.")
                ) : (
                  <div className="info-box">
                    <b>View-only sample balance</b>
                    <p>Physical count entry remains available for the oak-panel demonstration.</p>
                  </div>
                )}
              </>
            )}
            {modal === "resolve" && showIssueOriginal && (
              <div className="issue-original-view">
                <div className="source-head">
                  <div>
                    <b>{current.doc}</b>
                    <p>Original source · exact issue field</p>
                  </div>
                  <Badge>{current.field}</Badge>
                </div>
                <div className="paper issue-paper">
                  <div className="paper-brand">
                    KODA <span>FURNITURE</span>
                  </div>
                  <h3>
                    {current.doc === "PL-1024"
                      ? "PACKING LIST"
                      : current.doc === "BL-1024"
                        ? "BILL OF LADING"
                        : "PHIẾU GIAO HÀNG"}
                  </h3>
                  <div className="source-line highlight">
                    <span>{current.field}</span>
                    <b>{current.observed}</b>
                  </div>
                  <div className="source-line order-reference-line">
                    <span>Separate order reference · SO-1024</span>
                    <b>{current.expected}</b>
                  </div>
                  <p className="source-note">
                    The original document value is preserved. The order value is shown separately
                    for comparison.
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setShowIssueOriginal(false)}>
                  Back to issue
                </Button>
              </div>
            )}
            {modal === "resolve" && !showIssueOriginal && (
              <>
                <div className="issue-summary">
                  <span>
                    {current.doc} · {current.field}
                  </span>
                  <div>
                    <div>
                      <small>Order reference value</small>
                      <b>{current.expected}</b>
                    </div>
                    <div>
                      <small>Observed in source</small>
                      <b className="danger-text">{current.observed}</b>
                    </div>
                  </div>
                  <p>{current.impact}</p>
                </div>
                {nearMissText(current) && (
                  <div className="alert warning near-miss-alert">
                    <Icon name="alert" />
                    <div>
                      <b>Possible typo</b>
                      <p>{nearMissText(current)}</p>
                    </div>
                  </div>
                )}
                <div className="source-evidence">
                  <div>
                    <span>{`${lang === "vi" ? "Trích đoạn nguồn gốc" : "Original source excerpt"} · ${current.doc}`}</span>
                    <b>{current.excerpt}</b>
                    <small>The observed source value remains preserved after resolution.</small>
                  </div>
                  <Button variant="secondary" onClick={() => setShowIssueOriginal(true)}>
                    <Icon name="eye" size={15} /> View original
                  </Button>
                </div>
                <div className="field resolve-mode-label" style={{ marginBottom: -4 }}>
                  <span>How do you want to handle this difference?</span>
                </div>
                <div
                  className="source-toggle resolve-mode-toggle"
                  role="tablist"
                  style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", width: "100%" }}
                >
                  {(
                    [
                      ["correct", "Correct the value"],
                      ["accept", "Accept as is"],
                      ["ask", "Ask for clarification"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      role="tab"
                      aria-selected={resolveMode === mode}
                      className={resolveMode === mode ? "active" : ""}
                      onClick={() => setResolveMode(mode)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {resolveMode === "correct" && (
                  <>
                    <Field
                      label="Suggested value"
                      hint="From the existing order record only; it is not verified evidence."
                    >
                      <div className="suggested-value">
                        <input value={current.expected} readOnly />
                        <Button
                          variant="secondary"
                          onClick={() => setVerifiedValue(current.expected)}
                        >
                          Use suggestion
                        </Button>
                      </div>
                    </Field>
                    <Field
                      label="Verified effective value (required)"
                      hint={
                        issueId === "qty"
                          ? "Enter a positive whole number"
                          : "Enter the text verified from human evidence"
                      }
                    >
                      <input
                        type={issueId === "qty" ? "number" : "text"}
                        min={issueId === "qty" ? "1" : undefined}
                        step={issueId === "qty" ? "1" : undefined}
                        value={verifiedValue}
                        onChange={(event) => setVerifiedValue(event.target.value)}
                        placeholder={
                          issueId === "qty" ? "0" : "Enter only after human verification"
                        }
                      />
                    </Field>
                    <Field label="Resolution reason (required)">
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Why is this effective value verified?"
                      />
                    </Field>
                    <Field label="Human verification note (required)">
                      <textarea
                        value={evidenceNote}
                        onChange={(event) => setEvidenceNote(event.target.value)}
                        placeholder="Record the recount, corrected draft or item-code evidence checked…"
                      />
                    </Field>
                    {issueId === "qty" &&
                      verifiedValue.trim() &&
                      (!/^\d+$/.test(verifiedValue.trim()) || Number(verifiedValue) <= 0) && (
                        <small className="validation">
                          Quantity must be a positive whole number.
                        </small>
                      )}
                    {(!verifiedValue.trim() || !reason.trim() || !evidenceNote.trim()) && (
                      <small className="validation">
                        Enter a verified value, resolution reason and human verification note before
                        saving.
                      </small>
                    )}
                    <div className="info-box">
                      <b>Original preserved</b>
                      <p>This records an effective value; it does not alter the source document.</p>
                    </div>
                  </>
                )}
                {resolveMode === "accept" && (
                  <>
                    <p className="resolve-mode-note">
                      Keep the value observed in the source document. Use this when the difference
                      is expected and has been checked.
                    </p>
                    <Field label="Value kept">
                      <input value={current.observed} readOnly />
                    </Field>
                    <Field label="Reason for accepting (required)">
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Why is the source value acceptable?"
                      />
                    </Field>
                    <Field label="Human verification note (required)">
                      <textarea
                        value={evidenceNote}
                        onChange={(event) => setEvidenceNote(event.target.value)}
                        placeholder="Who confirmed it, and how?"
                      />
                    </Field>
                    {(!reason.trim() || !evidenceNote.trim()) && (
                      <small className="validation">
                        Enter a reason and a human verification note before accepting.
                      </small>
                    )}
                    <div className="info-box">
                      <b>Counts as resolved</b>
                      <p>
                        The status becomes Accepted. The original value stays on record for
                        approval.
                      </p>
                    </div>
                  </>
                )}
                {resolveMode === "ask" && (
                  <>
                    <Field label="To (required)">
                      <select value={clarifyTo} onChange={(e) => setClarifyTo(e.target.value)}>
                        <option value="">
                          {lang === "vi" ? "Chọn người nhận" : "Choose a recipient"}
                        </option>
                        {clarificationRecipients.map((recipient) => (
                          <option key={recipient.value} value={recipient.value}>
                            {recipient.value}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Subject (required)">
                      <input
                        value={clarifySubject}
                        onChange={(e) => setClarifySubject(e.target.value)}
                      />
                    </Field>
                    <Field label="Body (required)">
                      <textarea
                        className="email-body"
                        rows={10}
                        value={clarifyBody}
                        onChange={(e) => setClarifyBody(e.target.value)}
                      />
                    </Field>
                    {(!clarifyTo.trim() || !clarifySubject.trim() || !clarifyBody.trim()) && (
                      <small className="validation">To, subject and body are required.</small>
                    )}
                    <div className="info-box">
                      <b>Prototype: emails are not actually sent.</b>
                      <p>
                        Mark as sent sets this difference to Waiting for reply. It stays unresolved
                        and Mr Lim is notified.
                      </p>
                    </div>
                  </>
                )}
              </>
            )}
            {modal === "clarify" && (
              <>
                <p>This creates a pending clarification state only. It does not send an email.</p>
                <Field label="Clarification needed">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Describe the evidence needed…"
                  />
                </Field>
              </>
            )}
            {modal === "cancel" && (
              <>
                <div className="alert error">
                  <Icon name="alert" />
                  <div>
                    <b>Preserve history, stop further work</b>
                    <p>The record remains searchable and can be restored using Demo controls.</p>
                  </div>
                </div>
                <Field label="Cancellation reason (required)">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why should this review be cancelled?"
                  />
                </Field>
              </>
            )}
            {(modal === "return-doc" || modal === "return-purchase") && (
              <Field label="Return reason (required)">
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe what must be corrected…"
                />
              </Field>
            )}
            {modal === "usage" && (
              <>
                <Field label="Material">
                  <input value="MAT-OAK-PNL · panels" readOnly />
                </Field>
                <div className="two-fields">
                  <Field label="Actual input">
                    <input
                      id="usageInput"
                      type="number"
                      min="1"
                      value={usageInputDraft}
                      onChange={(event) => setUsageInputDraft(event.target.value)}
                    />
                  </Field>
                  <Field label="Net in product">
                    <input
                      id="usageNet"
                      type="number"
                      min="0"
                      value={usageNetDraft}
                      onChange={(event) => setUsageNetDraft(event.target.value)}
                    />
                  </Field>
                </div>
                <p className="field-hint">
                  Loss = input − net. No recoverable returns in this sample.
                </p>
              </>
            )}
            {modal === "issue" && (
              <>
                <div className="balance-box">
                  <div>
                    <span>Available</span>
                    <b>{available}</b>
                  </div>
                  <span>→</span>
                  <div>
                    <span>Requested</span>
                    <b>{selectedRequisition.quantity}</b>
                  </div>
                  <span>→</span>
                  <div>
                    <span>After issue</span>
                    <b>{available - Number(issueQty)} panels</b>
                  </div>
                </div>
                <Field label="Actually issued quantity">
                  <input
                    type="number"
                    min="1"
                    max={available}
                    value={issueQty}
                    onChange={(e) => setIssueQty(e.target.value)}
                  />
                </Field>
                {Number(issueQty) > available && (
                  <small className="validation">
                    Cannot issue more than {available} available panels.
                  </small>
                )}
                {Number(issueQty) >
                  (selectedRequisition.approvedQty || selectedRequisition.quantity) && (
                  <small className="validation">
                    Cannot issue more than the approved quantity of{" "}
                    {selectedRequisition.approvedQty || selectedRequisition.quantity}.
                  </small>
                )}
                <Field label="Issue note">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Warehouse issue reference…"
                  />
                </Field>
              </>
            )}
            {modal === "supplier" && (
              <>
                <Field label="Confirmed quantity">
                  <input value={`${proposalQty} panels`} readOnly />
                </Field>
                <Field label="Confirmed delivery date">
                  <input value="19 Nov 2026" readOnly />
                </Field>
                <Field label="Supporting note (required)">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Supplier reference or confirmation note…"
                  />
                </Field>
                <div className="info-box">
                  <b>Planning effect</b>
                  <p>
                    This counts as planned supply by 20 Nov. It does not increase on-hand stock.
                  </p>
                </div>
              </>
            )}
          </div>
          <div className="modal-actions">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            {modal === "reset" && (
              <Button variant="danger" onClick={() => resetDemo()}>
                Reset sample data
              </Button>
            )}
            {modal === "scan-slips" && (
              <Button
                disabled={
                  readableSlips.length < 1 || combinedSlipQuantity < 1 || slipHasInvalidField
                }
                onClick={() => {
                  const nextNumber =
                    Math.max(...requisitions.map((record) => Number(record.id.split("-")[1]))) + 1;
                  const workOrders = readableSlips.map((slip) => slip.workOrder);
                  const combined: RequisitionRecord = {
                    id: `MR-${nextNumber}`,
                    workOrder: workOrders.join(" + "),
                    material: "MAT-OAK-PNL",
                    quantity: combinedSlipQuantity,
                    purpose: "Combined handwritten slips",
                    status: "draft",
                  };
                  setRequisitions((records) => [...records, combined]);
                  setSelectedRequisitionId(combined.id);
                  log(
                    "Created combined material request from handwritten slips",
                    combined.id,
                    "Material Planning",
                    "requisition-detail",
                    {
                      effective: `MAT-OAK-PNL · ${combinedSlipQuantity} panels · ${workOrders.join(" + ")}`,
                      reason: "AI-read fields reviewed before draft creation",
                    },
                  );
                  close();
                  navigate("requisition-detail");
                  success(`${combined.id} created as Draft and logged`);
                }}
              >
                Create combined request
              </Button>
            )}
            {modal === "stock" && canWarehouse && selectedMaterial === "MAT-OAK-PNL" && (
              <Button
                disabled={
                  !reason.trim() ||
                  count.trim() === "" ||
                  Number(count) < 0 ||
                  !Number.isInteger(Number(count))
                }
                onClick={() => {
                  const old = onHand;
                  setOnHand(Number(count));
                  setLastCounted(`${role} · 18 Nov · 10:24 SGT`);
                  setProposal("draft");
                  setProposalQty(Math.max(0, gross - (Number(count) - 20)));
                  log(
                    "Recorded verified physical count",
                    "MAT-OAK-PNL",
                    "Material Planning",
                    "stock",
                    { original: `${old} panels`, effective: `${count} panels`, reason },
                  );
                  notify(
                    `Physical count updated on-hand to ${count} panels`,
                    "MAT-OAK-PNL",
                    "Material Planning",
                    "stock",
                  );
                  close();
                  success(`On-hand updated to ${count}; dependent gaps recalculated`);
                }}
              >
                Save physical count
              </Button>
            )}
            {modal === "resolve" && !showIssueOriginal && resolveMode === "correct" && (
              <Button
                disabled={
                  !verifiedValue.trim() ||
                  !reason.trim() ||
                  !evidenceNote.trim() ||
                  (issueId === "qty" &&
                    (!/^\d+$/.test(verifiedValue.trim()) || Number(verifiedValue) <= 0))
                }
                onClick={resolveIssue}
              >
                Save verified resolution
              </Button>
            )}
            {modal === "resolve" && !showIssueOriginal && resolveMode === "accept" && (
              <Button disabled={!reason.trim() || !evidenceNote.trim()} onClick={acceptIssue}>
                Accept as is
              </Button>
            )}
            {modal === "resolve" && !showIssueOriginal && resolveMode === "ask" && (
              <>
                <Button
                  variant="secondary"
                  disabled={!clarifyTo.trim() || !clarifySubject.trim() || !clarifyBody.trim()}
                  onClick={copyClarificationEmail}
                >
                  Copy email
                </Button>
                <Button
                  disabled={!clarifyTo.trim() || !clarifySubject.trim() || !clarifyBody.trim()}
                  onClick={markClarificationSent}
                >
                  Mark as sent
                </Button>
              </>
            )}
            {modal === "clarify" && (
              <Button
                disabled={!reason.trim()}
                onClick={() => {
                  setClarifications((items) => ({ ...items, [issueId]: reason.trim() }));
                  log(
                    "Created pending clarification",
                    "SO-1024",
                    "AI Document Checking",
                    "crosscheck-detail",
                    { reason },
                  );
                  close();
                  success("Clarification saved as pending; no email sent");
                }}
              >
                Save pending clarification
              </Button>
            )}
            {modal === "cancel" && (
              <Button
                variant="danger"
                disabled={!reason.trim()}
                onClick={() => {
                  setApproval("cancelled");
                  log(
                    "Cancelled document review",
                    "SO-1024",
                    "AI Document Checking",
                    "crosscheck-detail",
                    { reason },
                  );
                  close();
                  success("SO-1024 review cancelled");
                }}
              >
                Confirm cancellation
              </Button>
            )}
            {modal === "return-doc" && (
              <Button
                disabled={!reason.trim()}
                onClick={() => {
                  setApproval("returned");
                  setDecisionNote(reason.trim());
                  log(
                    "Returned document set for review",
                    "SO-1024",
                    "AI Document Checking",
                    "approval-detail",
                    { reason },
                  );
                  notify(
                    "Document set returned for review",
                    "SO-1024",
                    "AI Document Checking",
                    "crosscheck-detail",
                  );
                  close();
                  success("Returned to Grace for review");
                }}
              >
                Return document set
              </Button>
            )}
            {modal === "return-purchase" && (
              <Button
                disabled={!reason.trim()}
                onClick={() => {
                  setProposal("returned");
                  log(
                    "Returned purchase proposal",
                    "PP-26041",
                    "Material Planning",
                    "purchase-detail",
                    { reason },
                  );
                  close();
                  success("Proposal returned to Minh");
                }}
              >
                Return proposal
              </Button>
            )}
            {modal === "usage" && (
              <Button
                onClick={() => {
                  const input = Number(usageInputDraft),
                    net = Number(usageNetDraft);
                  if (input <= 0 || net < 0 || net > input) {
                    success("Enter positive input and net between 0 and input");
                    return;
                  }
                  setUsageRecords((r) => [
                    ...r,
                    { date: "18 Nov", work: `WO-260${r.length + 10}`, input, net },
                  ]);
                  log(
                    "Recorded production usage sample",
                    "MAT-OAK-PNL",
                    "Material Planning",
                    "usage",
                    {
                      effective: `Input ${input} · net ${net} · loss ${input - net}`,
                      reason: "Production close-out sample",
                    },
                  );
                  close();
                  success("Usage sample added; suggestion and report updated");
                }}
              >
                Save usage record
              </Button>
            )}
            {modal === "issue" && (
              <Button
                disabled={
                  !reason.trim() ||
                  Number(issueQty) <= 0 ||
                  Number(issueQty) > available ||
                  Number(issueQty) >
                    (selectedRequisition.approvedQty || selectedRequisition.quantity) ||
                  selectedRequisition.status === "issued"
                }
                onClick={() => {
                  const q = Number(issueQty);
                  setOnHand((h) => h - q);
                  updateSelectedRequisition({
                    status: "issued",
                    issuedQty: q,
                    issueReason: reason,
                  });
                  setProposal("draft");
                  setProposalQty(Math.max(0, gross - (available - q)));
                  log(
                    "Recorded actual material issue",
                    selectedRequisition.id,
                    "Material Planning",
                    "requisition-detail",
                    {
                      original: `On hand ${onHand}`,
                      effective: `Issued ${q} · on hand ${onHand - q}`,
                      reason,
                    },
                  );
                  notify(
                    `${q} panels issued; stock and planning updated`,
                    selectedRequisition.id,
                    "Material Planning",
                    "requisition-detail",
                  );
                  close();
                  success(`${q} panels issued; on-hand is now ${onHand - q}`);
                }}
              >
                Confirm actual issue
              </Button>
            )}
            {modal === "supplier" && (
              <Button
                disabled={!reason.trim() || proposal === "confirmed"}
                onClick={() => {
                  setProposal("confirmed");
                  log(
                    "Recorded supplier confirmation",
                    "PP-26041",
                    "Material Planning",
                    "purchase-detail",
                    { effective: `${proposalQty} panels · 19 Nov`, reason },
                  );
                  notify(
                    "Supplier confirmation now counts as planned supply",
                    "SO-26041",
                    "Material Planning",
                    "requirement-detail",
                  );
                  close();
                  success("Supplier confirmation recorded once; on-hand unchanged");
                }}
              >
                Record confirmation
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {ModalContent()}
    </div>
  );
}
