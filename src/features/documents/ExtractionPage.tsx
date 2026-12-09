import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Field, Icon } from "../../ui";
import { documentSamples, documents, extractionDateLabels, isValidExtractionDate, type ExtractionField } from "../demo/data";
import { viInterface } from "../../i18n/viInterface";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Extraction view, moved unchanged onto the demo store. */
export function ExtractionPage() {
  const {
    extractionState,
    setExtractionState,
    selectedDocument,
    setSelectedDocument,
    selectedExtractionField,
    setSelectedExtractionField,
    extractionEditValue,
    setExtractionEditValue,
    extractionEditReason,
    setExtractionEditReason,
    setClarifications,
    readingSummaryVisible,
    dnTranslationMode,
    setDnTranslationMode,
    setSentToCrosscheck,
    role,
    tr,
    activeDocumentIds,
    commercialInvoiceMissing,
    fieldConfidence,
    confidencePercent,
    fieldReviewReason,
    extractionBlockers,
    extractionConfirmed,
    hasAllDocuments,
    notify,
    log,
    success,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Extraction = () => {
    const sample = documentSamples[selectedDocument];
    const states = extractionState[selectedDocument];
    const presentFields = sample.fields.filter((field) => field.present !== false);
    const confirmedCount = presentFields.filter((field) => states[field.key]?.confirmed).length;
    const pendingFields = presentFields.filter((field) => !states[field.key]?.confirmed);
    const selectedField =
      sample.fields.find((field) => field.key === selectedExtractionField) || sample.fields[0];
    const selectedState = states[selectedField.key];
    const selectedFieldIsDate = extractionDateLabels.has(selectedField.label);
    const extractionDateInvalid =
      selectedFieldIsDate && !isValidExtractionDate(extractionEditValue.trim());
    const pendingHighConfidenceFields = Object.entries(documentSamples).flatMap(
      ([documentId, document]) =>
        activeDocumentIds.includes(documentId)
          ? document.fields
              .filter(
                (field) =>
                  field.present !== false &&
                  fieldConfidence(documentId, field) === "High" &&
                  !extractionState[documentId]?.[field.key]?.confirmed,
              )
              .map((field) => ({ documentId, field }))
          : [],
    );
    const pendingReviewCount = Object.entries(documentSamples).reduce(
      (count, [documentId, document]) =>
        count +
        (activeDocumentIds.includes(documentId)
          ? document.fields.filter(
              (field) =>
                field.present !== false &&
                fieldConfidence(documentId, field) === "Review" &&
                !extractionState[documentId]?.[field.key]?.confirmed,
            ).length
          : 0),
      0,
    );
    const missingRequired = Object.entries(documentSamples).flatMap(([documentId, document]) =>
      activeDocumentIds.includes(documentId)
        ? document.fields.filter(
            (field) =>
              field.required &&
              field.present !== false &&
              !extractionState[documentId]?.[field.key]?.value.trim(),
          )
        : [],
    );
    const chooseField = (field: ExtractionField) => {
      setSelectedExtractionField(field.key);
      setExtractionEditValue(states[field.key]?.value || "");
      setExtractionEditReason("");
    };
    const switchDocument = (documentId: string) => {
      const document = documentSamples[documentId];
      const nextField =
        document.fields.find(
          (field) =>
            field.present !== false && !extractionState[documentId]?.[field.key]?.confirmed,
        ) ||
        document.fields.find((field) => field.present !== false) ||
        document.fields[0];
      setSelectedDocument(documentId);
      setSelectedExtractionField(nextField.key);
      setExtractionEditValue(extractionState[documentId]?.[nextField.key]?.value || "");
      setExtractionEditReason("");
    };
    const saveExtractionEdit = () => {
      if (!extractionEditValue.trim() || !extractionEditReason.trim() || extractionDateInvalid) {
        success("A corrected value and modification reason are required.");
        return;
      }
      const previous = states[selectedField.key];
      setExtractionState((current) => ({
        ...current,
        [selectedDocument]: {
          ...current[selectedDocument],
          [selectedField.key]: {
            ...previous,
            value: extractionEditValue.trim(),
            confirmed: true,
            modified: extractionEditValue.trim() !== previous.original,
            reason: extractionEditReason.trim(),
            actor: role,
            time: "18 Nov 2026 · 10:24 SGT",
          },
        },
      }));
      log(
        `Corrected extracted ${selectedField.label.toLowerCase()}`,
        selectedDocument,
        "AI Document Checking",
        "extraction",
        {
          original: previous.original,
          effective: extractionEditValue.trim(),
          reason: extractionEditReason.trim(),
        },
      );
      setExtractionEditReason("");
      success(`${selectedField.label} saved with its modification reason`);
    };
    const confirmHighConfidenceFields = () => {
      const confirmedFieldCount = pendingHighConfidenceFields.length;
      setExtractionState((current) =>
        Object.fromEntries(
          Object.entries(current).map(([documentId, documentStates]) => [
            documentId,
            activeDocumentIds.includes(documentId)
              ? Object.fromEntries(
                  Object.entries(documentStates).map(([key, state]) => {
                    const field = documentSamples[documentId].fields.find(
                      (candidate) => candidate.key === key,
                    );
                    return [
                      key,
                      field &&
                      field.present !== false &&
                      fieldConfidence(documentId, field) === "High" &&
                      !state.confirmed
                        ? {
                            ...state,
                            confirmed: true,
                            actor: role,
                            time: "18 Nov 2026 · 10:24 SGT",
                            reason: "High-confidence extraction confirmed in bulk",
                          }
                        : state,
                    ];
                  }),
                )
              : documentStates,
          ]),
        ),
      );
      log(
        `Confirmed ${confirmedFieldCount} high-confidence fields`,
        "SO-1024",
        "AI Document Checking",
        "extraction",
        {
          effective: `${confirmedFieldCount} fields confirmed`,
          reason: `${pendingReviewCount} review-confidence fields left for manual checking`,
        },
      );
      success(
        `${confirmedFieldCount} fields confirmed. ${pendingReviewCount} ${pendingReviewCount === 1 ? "needs" : "need"} your check.`,
      );
    };
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("documents")}>
              Back to shipment
            </Button>
          }
        />
        {readingSummaryVisible && (
          <Card className="reading-summary-card">
            <div>
              <span className="eyebrow">Reading summary</span>
              <b>
                {lang === "vi"
                  ? `Đã đọc ${activeDocumentIds.length} chứng từ trong 42 giây · Chi phí AI S$0,14 · tiết kiệm khoảng 35 phút nhập liệu thủ công`
                  : `${activeDocumentIds.length} documents read in 42 s · AI cost S$0.14 · about 35 min of manual typing saved`}
              </b>
            </div>
            <Badge tone="green">AI extraction complete</Badge>
          </Card>
        )}
        <div className="review-tabs">
          {documents
            .filter((document) => activeDocumentIds.includes(document.id))
            .map((document) => {
              const documentFields = documentSamples[document.id].fields.filter(
                (field) => field.present !== false,
              );
              const documentConfirmedCount = documentFields.filter(
                (field) => extractionState[document.id]?.[field.key]?.confirmed,
              ).length;
              const hasPending = documentFields.some(
                (field) => !extractionState[document.id]?.[field.key]?.confirmed,
              );
              return (
                <button
                  className={selectedDocument === document.id ? "active" : ""}
                  onClick={() => switchDocument(document.id)}
                  key={document.id}
                >
                  <span className="review-tab-label">{document.id}</span>
                  <span className="review-tab-count">
                    {documentConfirmedCount}/{documentFields.length} {tr("Confirmed").toLowerCase()}
                  </span>
                  {hasPending && <span className="review-tab-dot" />}
                </button>
              );
            })}
        </div>
        <div className="extraction-grid">
          <Card className="source-view">
            <div className="source-head">
              <div>
                <b>{selectedDocument}</b>
                <p>
                  {documents.find((document) => document.id === selectedDocument)?.type} ·{" "}
                  {lang === "vi" ? "Nguồn gốc" : "Original source"}
                </p>
              </div>
              {selectedDocument === "DN-1024" ? (
                <div className="source-toggle">
                  <button
                    className={dnTranslationMode === "original" ? "active" : ""}
                    onClick={() => setDnTranslationMode("original")}
                  >
                    Original
                  </button>
                  <button
                    className={dnTranslationMode === "translated" ? "active" : ""}
                    onClick={() => setDnTranslationMode("translated")}
                  >
                    English translation
                  </button>
                </div>
              ) : (
                <Badge>{sample.language}</Badge>
              )}
            </div>
            <div
              className={`paper ${
                selectedDocument === "DN-1024" && dnTranslationMode === "original"
                  ? "handwritten-note"
                  : ""
              }`}
            >
              <div className="paper-brand">
                KODA <span>FURNITURE</span>
              </div>
              <h3>
                {selectedDocument === "DN-1024" && dnTranslationMode === "translated"
                  ? "DELIVERY NOTE (translated)"
                  : sample.title}
              </h3>
              {sample.fields.map((field) => (
                <div
                  className={`source-line ${selectedField.key === field.key ? "highlight" : ""} ${
                    field.present === false ? "source-absent" : ""
                  }`}
                  key={field.key}
                  onClick={() => chooseField(field)}
                >
                  <span>
                    {selectedDocument === "DN-1024" && dnTranslationMode === "translated"
                      ? field.label
                      : field.sourceLabel}
                  </span>
                  <b>
                    {field.present === false
                      ? "Not present in source"
                      : selectedDocument === "DN-1024" &&
                          dnTranslationMode === "translated" &&
                          field.key === "description"
                        ? "Oak dining table 180 cm"
                        : selectedDocument === "DN-1024" &&
                            dnTranslationMode === "translated" &&
                            field.key === "unit"
                          ? "tables"
                          : field.original}
                  </b>
                </div>
              ))}
              {selectedDocument === "DN-1024" && dnTranslationMode === "original" && (
                <div className="translation">
                  <b>{lang === "vi" ? "Bản gốc tiếng Việt" : "Vietnamese original"}</b>
                  <p>
                    {lang === "vi"
                      ? "Chọn “Bản dịch tiếng Anh” để xem bản đọc tiếng Anh. Các giá trị gốc được giữ nguyên."
                      : "Select “English translation” to view an English reading. Original values are preserved."}
                  </p>
                </div>
              )}
            </div>
          </Card>
          <Card>
            <div className="section-head">
              <div>
                <h3>Extracted fields</h3>
                <p>Values below come from this document, not from the order reference.</p>
              </div>
              <span className="counter">
                {lang === "vi"
                  ? `${confirmedCount}/${presentFields.length} đã xác nhận`
                  : `${confirmedCount}/${presentFields.length} confirmed`}
              </span>
            </div>
            {role !== "Mr Lim" && (
              <Button
                variant="secondary"
                disabled={pendingHighConfidenceFields.length === 0}
                title={
                  pendingHighConfidenceFields.length === 0
                    ? lang === "vi"
                      ? viInterface["All high-confidence fields are confirmed"]
                      : "All high-confidence fields are confirmed"
                    : undefined
                }
                onClick={confirmHighConfidenceFields}
              >
                <Icon name="check" size={15} />
                Confirm all high-confidence fields
              </Button>
            )}
            <div className="field-list extraction-field-list">
              {sample.fields.map((field) => {
                const state = states[field.key];
                const absent = field.present === false;
                const confidence = fieldConfidence(selectedDocument, field);
                const reviewReason = fieldReviewReason(selectedDocument, field);
                const dnEnglishValue =
                  field.key === "description" && state.value === field.original
                    ? "Oak dining table 180 cm"
                    : field.key === "unit" && state.value === field.original
                      ? "tables"
                      : state.value;
                return (
                  <button
                    className={`extracted-field ${selectedField.key === field.key ? "active" : ""}`}
                    key={field.key}
                    onClick={() => chooseField(field)}
                  >
                    <div>
                      {selectedDocument === "DN-1024" && (
                        <small className="dn-original-field" data-preserve-language>
                          {field.sourceLabel}: {field.present === false ? "N/A" : field.original}
                        </small>
                      )}
                      <span>
                        {selectedDocument === "DN-1024" ? (
                          <span data-preserve-language>{field.label}</span>
                        ) : (
                          field.label
                        )}{" "}
                        {field.required && <em>Required</em>}
                      </span>
                      <b data-preserve-language={selectedDocument === "DN-1024" || undefined}>
                        {absent
                          ? "N/A"
                          : selectedDocument === "DN-1024"
                            ? dnEnglishValue
                            : state.value}
                      </b>
                      {!absent && confidence === "Review" && reviewReason && (
                        <small className="review-reason">
                          {lang === "vi" ? viInterface[reviewReason] || reviewReason : reviewReason}
                        </small>
                      )}
                      <small>
                        {absent
                          ? "Not present in source · does not block review"
                          : state.modified
                            ? lang === "vi"
                              ? `Trích xuất ban đầu: “${state.original}” · được sửa bởi ${state.actor}`
                              : `Original extraction: “${state.original}” · edited by ${state.actor}`
                            : lang === "vi"
                              ? `${
                                  confidence === "Review" ? "Cần rà soát" : "Độ tin cậy cao"
                                } · ${confidencePercent(selectedDocument, field)}% · Nguồn: ${viInterface[field.sourceLabel] || field.sourceLabel}`
                              : `${confidence} confidence · ${confidencePercent(selectedDocument, field)}% · Source: ${field.sourceLabel} row`}
                      </small>
                    </div>
                    {absent ? (
                      <Badge>Not applicable</Badge>
                    ) : state.confirmed ? (
                      <Badge tone="green">{state.modified ? "Corrected" : "Confirmed"}</Badge>
                    ) : confidence === "High" ? (
                      <Badge>To confirm</Badge>
                    ) : (
                      <Badge tone="amber">Verify extraction</Badge>
                    )}
                  </button>
                );
              })}
            </div>
            {selectedField.present === false ? (
              <div className="info-box extraction-editor">
                <b>{selectedField.label} is not present in this source</b>
                <p>No value or confirmation task is generated, and it does not block submission.</p>
              </div>
            ) : (
              <div className="extraction-editor">
                <div className="section-head">
                  <div>
                    <h3>Review selected field</h3>
                    <p>
                      {lang === "vi"
                        ? `Vị trí nguồn: ${
                            viInterface[selectedField.sourceLabel] || selectedField.sourceLabel
                          } · giá trị gốc “${selectedState.original}”`
                        : `Source location: ${selectedField.sourceLabel} · original “${selectedState.original}”`}
                    </p>
                  </div>
                  {role !== "Mr Lim" && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setExtractionEditValue(selectedState.value);
                        requestAnimationFrame(() => {
                          document
                            .querySelector(".source-view")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        });
                        success(`${selectedDocument} · ${selectedField.label} highlighted`);
                      }}
                    >
                      <Icon name="eye" size={15} /> View source
                    </Button>
                  )}
                </div>
                {!selectedState.confirmed && role !== "Mr Lim" && (
                  <div className="verify-box">
                    <h4>
                      {lang === "vi"
                        ? `Xác minh ${
                            viInterface[selectedField.label]?.toLowerCase() ||
                            selectedField.label.toLowerCase()
                          } từ bản gốc`
                        : `Verify ${selectedField.label.toLowerCase()} from original`}
                    </h4>
                    <p>
                      Confirm only that the extraction accurately reflects this source document.
                    </p>
                    <Button
                      onClick={() => {
                        setExtractionState((current) => ({
                          ...current,
                          [selectedDocument]: {
                            ...current[selectedDocument],
                            [selectedField.key]: {
                              ...current[selectedDocument][selectedField.key],
                              confirmed: true,
                              actor: role,
                              time: "18 Nov 2026 · 10:24 SGT",
                              reason: "Confirmed against original source",
                            },
                          },
                        }));
                        log(
                          `Verified ${selectedField.label.toLowerCase()} extraction`,
                          selectedDocument,
                          "AI Document Checking",
                          "extraction",
                          {
                            original: selectedState.original,
                            effective: selectedState.value,
                            reason: "Confirmed against original source",
                          },
                        );
                        success(`${selectedField.label} verified for ${selectedDocument}`);
                      }}
                    >
                      Confirm from original
                    </Button>
                  </div>
                )}
                {role !== "Mr Lim" && (
                  <div className="edit-extraction">
                    <Field label="Extracted value">
                      <>
                        <input
                          value={extractionEditValue}
                          aria-invalid={extractionDateInvalid}
                          onChange={(event) => setExtractionEditValue(event.target.value)}
                        />
                        {extractionDateInvalid && (
                          <small className="validation extraction-date-validation">
                            Enter a real date in DD/MM/YYYY format, for example 18/11/2026.
                          </small>
                        )}
                      </>
                    </Field>
                    <Field
                      label="Modification reason"
                      hint="Required only when correcting an AI reading. Document comparisons happen in Cross-check."
                    >
                      <textarea
                        value={extractionEditReason}
                        onChange={(event) => setExtractionEditReason(event.target.value)}
                        placeholder="Describe the extraction reading error…"
                      />
                    </Field>
                    <Button
                      variant="secondary"
                      disabled={
                        !extractionEditValue.trim() ||
                        !extractionEditReason.trim() ||
                        extractionDateInvalid
                      }
                      onClick={saveExtractionEdit}
                    >
                      Save extraction correction
                    </Button>
                    {selectedState.modified && (
                      <small className="edit-history">
                        {lang === "vi" ? "Thay đổi gần nhất" : "Last change"}:{" "}
                        {selectedState.original} → {selectedState.value} · {selectedState.reason} ·{" "}
                        {selectedState.actor} · {selectedState.time}
                      </small>
                    )}
                  </div>
                )}
              </div>
            )}
            {pendingFields.length === 0 && (
              <div className="success-box">
                <Icon name="check" />
                <div>
                  <b>This document has no pending extraction checks</b>
                  <p>All extracted fields in this document have been confirmed.</p>
                </div>
              </div>
            )}
            {missingRequired.length > 0 && (
              <div className="alert error">
                <Icon name="alert" />
                <div>
                  <b>Required source data is missing</b>
                  <p>Restore or correct the required field before sending to cross-check.</p>
                </div>
              </div>
            )}
            {!extractionConfirmed && extractionBlockers[0] && (
              <div className="handoff-blocker">
                <Icon name="alert" size={16} />
                <div>
                  <b>Shipment handoff blocked</b>
                  <p>
                    {lang === "vi"
                      ? `${selectedDocument} đã xác nhận ${confirmedCount}/${presentFields.length}, nhưng ${extractionBlockers[0].documentId} vẫn cần ${(
                          viInterface[extractionBlockers[0].field.label] ||
                          extractionBlockers[0].field.label
                        ).toLowerCase()}.`
                      : `${selectedDocument} is ${confirmedCount}/${presentFields.length} confirmed, but ${extractionBlockers[0].documentId} still needs ${extractionBlockers[0].field.label}.`}
                  </p>
                </div>
                {role !== "Mr Lim" && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const blocker = extractionBlockers[0];
                      setSelectedDocument(blocker.documentId);
                      setSelectedExtractionField(blocker.field.key);
                      setExtractionEditValue(
                        extractionState[blocker.documentId][blocker.field.key].value,
                      );
                      setExtractionEditReason("");
                      requestAnimationFrame(() =>
                        document
                          .querySelector(".source-view")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                      );
                    }}
                  >
                    Review {extractionBlockers[0].documentId}
                  </Button>
                )}
              </div>
            )}
            {role !== "Mr Lim" && (
              <>
                <Button
                  disabled={
                    !extractionConfirmed || missingRequired.length > 0 || commercialInvoiceMissing
                  }
                  onClick={() => {
                    const missingBillOfLading = !hasAllDocuments;
                    setSentToCrosscheck(true);
                    if (missingBillOfLading) {
                      setClarifications((current) => ({
                        ...current,
                        "missing-bl": "Bill of lading missing",
                      }));
                    }
                    log(
                      "SO-1024 sent to cross-check",
                      "SO-1024",
                      "AI Document Checking",
                      "crosscheck-detail",
                    );
                    notify(
                      missingBillOfLading
                        ? "SO-1024 sent with 1 missing document"
                        : "SO-1024 is ready for cross-check",
                      "SO-1024",
                      "AI Document Checking",
                      "crosscheck-detail",
                    );
                    navigate("crosscheck-detail");
                    success(
                      missingBillOfLading
                        ? "Sent with 1 missing document"
                        : "SO-1024 sent to cross-check. Mr Lim has been notified.",
                    );
                  }}
                >
                  Confirm and send to cross-check
                </Button>
                {commercialInvoiceMissing && (
                  <div className="alert error missing-invoice-handoff">
                    <Icon name="alert" size={17} />
                    <div>
                      <b>Add the commercial invoice before sending SO-1024 to cross-check.</b>
                    </div>
                    <Button variant="secondary" onClick={() => navigate("upload")}>
                      Add invoice
                    </Button>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Extraction()}
    </div>
  );
}
