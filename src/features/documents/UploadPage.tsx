import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { detectedDocumentTypes, documentSamples, documents, shipmentFileNames } from "../demo/data";
import { viInterface } from "../../i18n/viInterface";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Upload view, moved unchanged onto the demo store. */
export function UploadPage() {
  const {
    scenario,
    extractionState,
    setExtractionState,
    setSelectedDocument,
    setSelectedExtractionField,
    setExtractionEditValue,
    uploadStatus,
    setUploadStatus,
    readingPhase,
    setReadingPhase,
    documentTypes,
    setDocumentTypes,
    selectedUploadDocumentIds,
    setSelectedUploadDocumentIds,
    setScenarioFilesAdded,
    resolvedUploadErrors,
    setResolvedUploadErrors,
    duplicateUpload,
    setDuplicateUpload,
    setReadingSummaryVisible,
    uploadInputRef,
    scenarioHasNoFiles,
    activeDocumentIds,
    commercialInvoiceMissing,
    fieldConfidence,
    documentConfidencePercent,
    success,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Upload = () => {
    const unsupported = scenario === "Unsupported file" || scenario === "Unsupported file type";
    const oversized = scenario === "File too big" || scenario === "File over 10 MB";
    const blurry = scenario === "Unreadable scan" || scenario === "Scan too blurry to read";
    const availableDocuments = documents.filter((document) =>
      activeDocumentIds.includes(document.id),
    );
    const missingUploadDocuments = documents.filter(
      (document) => !activeDocumentIds.includes(document.id),
    );
    const otherMissingUploadDocuments = missingUploadDocuments.filter(
      (document) => document.id !== "CI-1024",
    );
    const unsupportedBlocked =
      unsupported &&
      selectedUploadDocumentIds.includes("CI-1024") &&
      !resolvedUploadErrors["CI-1024"];
    const blurryBlocked =
      blurry && selectedUploadDocumentIds.includes("BL-1024") && !resolvedUploadErrors["BL-1024"];
    const oversizedBlocked =
      oversized &&
      selectedUploadDocumentIds.includes("BL-1024") &&
      !resolvedUploadErrors["oversized-scan"];
    const duplicateBlocked = duplicateUpload;
    const hasBlockingFileError =
      scenarioHasNoFiles ||
      availableDocuments.length === 0 ||
      unsupportedBlocked ||
      blurryBlocked ||
      oversizedBlocked ||
      duplicateBlocked;
    const displayDocuments = availableDocuments.filter(
      (document) => !(oversizedBlocked && document.id === "BL-1024"),
    );
    const billOfLadingMissing = !availableDocuments.some(
      (document) => documentTypes[document.id] === "Bill of lading",
    );
    const readingLabel = (documentId: string) => {
      if (readingPhase === 0) return "Detecting type";
      if (readingPhase === 1) return "Extracting fields";
      return documentId === "DN-1024" ? "Translating Vietnamese" : "Finishing extraction";
    };
    const addScenarioFiles = (files?: FileList | null) => {
      setScenarioFilesAdded(true);
      setSelectedUploadDocumentIds(documents.map((document) => document.id));
      if (
        files &&
        [...files].some((file) => /CI-1024/i.test(file.name)) &&
        selectedUploadDocumentIds.includes("CI-1024")
      ) {
        setDuplicateUpload(true);
      }
      success("Shipment files added");
    };
    const readingButtonLabel =
      uploadStatus !== "processing"
        ? "Read documents"
        : readingPhase < 2
          ? lang === "vi"
            ? `Đang đọc ${availableDocuments.length} chứng từ…`
            : `Reading ${availableDocuments.length} documents…`
          : lang === "vi"
            ? "Đang dịch phiếu giao hàng tiếng Việt…"
            : "Translating Vietnamese delivery note…";
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("documents")}>
              Cancel
            </Button>
          }
        />
        <div className="tabs">
          <button className="active">Sample files</button>
          <button
            onClick={() => success("Phone-photo sample selected; camera access is not required")}
          >
            Phone photo
          </button>
        </div>
        <div className="upload-layout">
          <Card>
            <div
              className="dropzone"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                addScenarioFiles(event.dataTransfer.files);
              }}
            >
              <div className="upload-icon">
                <Icon name="upload" size={26} />
              </div>
              <h3>Drag and drop shipment documents</h3>
              <p>PDF, Excel, JPG/PNG scans · up to 10 MB each</p>
              <div className="button-row">
                <label className="btn ghost file-label">
                  Browse files
                  <input
                    ref={uploadInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.xlsx,.xls,.jpg,.jpeg,.png"
                    onChange={(event) => addScenarioFiles(event.target.files)}
                  />
                </label>
              </div>
            </div>
            <div className="file-list">
              {scenarioHasNoFiles || availableDocuments.length === 0 ? (
                <Empty
                  title="No documents yet"
                  body="Add the shipment's invoice, packing list, bill of lading and delivery note."
                  icon="upload"
                  action={
                    <Button variant="secondary" onClick={() => addScenarioFiles()}>
                      Browse files
                    </Button>
                  }
                />
              ) : (
                displayDocuments.map((d) => {
                  const fileError =
                    unsupportedBlocked && d.id === "CI-1024"
                      ? "This file type isn't supported. Upload PDF, Excel or an image."
                      : blurryBlocked && d.id === "BL-1024"
                        ? "BL-1024 is too blurry to read. Upload a clearer scan or enter the fields by hand."
                        : "";
                  const fileName =
                    unsupportedBlocked && d.id === "CI-1024"
                      ? "CI-1024.zip"
                      : shipmentFileNames[d.id];
                  const extension = fileName.split(".").pop() || "";
                  const reviewConfidence = documentSamples[d.id].fields.some(
                    (field) =>
                      field.present !== false &&
                      fieldConfidence(d.id, field) === "Review" &&
                      !extractionState[d.id][field.key]?.confirmed,
                  );
                  return (
                    <div className="upload-file" key={d.id}>
                      <div className="file-icon">{extension.toUpperCase()}</div>
                      <div className="upload-file-details">
                        <b>{fileName}</b>
                        {fileError ? (
                          <p className="file-error">{fileError}</p>
                        ) : uploadStatus === "processing" ? (
                          <p className="reading-status">
                            <span className="reading-spinner" />
                            {readingLabel(d.id)}
                          </p>
                        ) : (
                          <select
                            className="document-type-select"
                            aria-label={`${d.id} document type`}
                            value={documentTypes[d.id]}
                            onChange={(event) => {
                              setDocumentTypes((current) => ({
                                ...current,
                                [d.id]: event.target.value,
                              }));
                              success(`${d.id} document type updated`);
                            }}
                          >
                            {detectedDocumentTypes.map((type) => (
                              <option key={type} value={type}>
                                {lang === "vi" ? viInterface[type] || type : type}
                              </option>
                            ))}
                          </select>
                        )}
                        {!fileError && uploadStatus !== "processing" && (
                          <small className="upload-file-meta">
                            {lang === "vi"
                              ? `Được lưu trong SO-1024 · ${
                                  reviewConfidence ? "Cần rà soát" : "Độ tin cậy cao"
                                }${
                                  d.id === "DN-1024"
                                    ? " · Bản quét viết tay"
                                    : d.id === "BL-1024"
                                      ? " · Đã quét"
                                      : ""
                                }`
                              : `Filed under SO-1024 · ${
                                  reviewConfidence ? "Review" : "High"
                                } confidence${
                                  d.id === "DN-1024"
                                    ? " · Scanned handwritten"
                                    : d.id === "BL-1024"
                                      ? " · Scanned"
                                      : ""
                                }`}
                          </small>
                        )}
                      </div>
                      {fileError ? (
                        blurryBlocked && d.id === "BL-1024" ? (
                          <div className="button-row">
                            <Button
                              variant="secondary"
                              onClick={() =>
                                setResolvedUploadErrors((current) => ({
                                  ...current,
                                  "BL-1024": true,
                                }))
                              }
                            >
                              Upload clearer scan
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() => {
                                setResolvedUploadErrors((current) => ({
                                  ...current,
                                  "BL-1024": true,
                                }));
                                setExtractionState((current) => ({
                                  ...current,
                                  "BL-1024": Object.fromEntries(
                                    Object.entries(current["BL-1024"]).map(([key, state]) => [
                                      key,
                                      { ...state, confirmed: false },
                                    ]),
                                  ),
                                }));
                                setSelectedDocument("BL-1024");
                                setSelectedExtractionField("documentNo");
                                setExtractionEditValue(extractionState["BL-1024"].documentNo.value);
                                navigate("extraction");
                              }}
                            >
                              Enter by hand
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="secondary"
                            onClick={() =>
                              setSelectedUploadDocumentIds((current) =>
                                current.filter((documentId) => documentId !== d.id),
                              )
                            }
                          >
                            Remove file
                          </Button>
                        )
                      ) : uploadStatus === "done" ? (
                        <Badge tone="green">Read</Badge>
                      ) : (
                        <Badge tone={reviewConfidence ? "amber" : "green"}>
                          {uploadStatus === "processing"
                            ? "Processing"
                            : reviewConfidence
                              ? "Review"
                              : "High"}
                          {uploadStatus !== "processing" &&
                            ` · ${documentConfidencePercent(d.id)}%`}
                        </Badge>
                      )}
                      <button
                        className="icon-btn"
                        aria-label={`Remove ${d.id}`}
                        disabled={uploadStatus === "processing"}
                        onClick={() => {
                          setSelectedUploadDocumentIds((current) =>
                            current.filter((documentId) => documentId !== d.id),
                          );
                          success(`${d.id} removed from this selection`);
                        }}
                      >
                        <Icon name="close" />
                      </button>
                    </div>
                  );
                })
              )}
              {oversizedBlocked && (
                <div className="upload-file file-error-row">
                  <div className="file-icon">PDF</div>
                  <div>
                    <b>BL-1024-scan.pdf · 14 MB</b>
                    <p className="file-error">
                      This file is over 10 MB. Compress it or upload a smaller scan.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setResolvedUploadErrors((current) => ({
                        ...current,
                        "oversized-scan": true,
                      }));
                      setSelectedUploadDocumentIds((current) =>
                        current.filter((documentId) => documentId !== "BL-1024"),
                      );
                      success("BL-1024-scan.pdf removed from this selection");
                    }}
                  >
                    Remove
                  </Button>
                  <Badge tone="red">File too big</Badge>
                </div>
              )}
              {duplicateUpload && (
                <div className="upload-file duplicate-upload-row">
                  <div className="file-icon">XLSX</div>
                  <div>
                    <b>CI-1024-copy.xlsx</b>
                    <p>CI-1024 is already filed under SO-1024. Replace it or remove this copy?</p>
                  </div>
                  <div className="button-row">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setDuplicateUpload(false);
                        success("Duplicate copy replaced the existing CI-1024");
                      }}
                    >
                      Replace
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setDuplicateUpload(false);
                        success("Duplicate copy removed");
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                  <Badge tone="amber">Duplicate</Badge>
                </div>
              )}
              {commercialInvoiceMissing && (
                <div className="alert error upload-required-notice">
                  <Icon name="alert" size={17} />
                  <div>
                    <b>
                      Commercial invoice missing. KodaFlow needs the invoice to check this shipment.
                    </b>
                  </div>
                  <Button variant="secondary" onClick={() => uploadInputRef.current?.click()}>
                    Add invoice
                  </Button>
                </div>
              )}
              {(availableDocuments.length === 0 || otherMissingUploadDocuments.length > 0) && (
                <div className="upload-notice">
                  <Icon name="alert" size={17} />
                  <span>
                    {availableDocuments.length === 0
                      ? lang === "vi"
                        ? viInterface[
                            "No documents added yet. Add the commercial invoice, packing list, bill of lading and delivery note."
                          ]
                        : "No documents added yet. Add the commercial invoice, packing list, bill of lading and delivery note."
                      : lang === "vi"
                        ? `Chứng từ còn thiếu: ${otherMissingUploadDocuments
                            .map(
                              (document) =>
                                `${viInterface[document.type] || document.type} ${document.id}`,
                            )
                            .join(", ")}.`
                        : `Missing documents: ${otherMissingUploadDocuments
                            .map((document) => `${document.type} ${document.id}`)
                            .join(", ")}.`}
                  </span>
                </div>
              )}
            </div>
          </Card>
          <Card className="aside-card">
            <h3>What happens next</h3>
            <ul className="check-list">
              <li>
                <Icon name="check" /> Read fields from each source
              </li>
              <li>
                <Icon name="check" /> Verify uncertain extraction
              </li>
              <li>
                <Icon name="check" /> Send confirmed extraction to Cross-check
              </li>
            </ul>
            <div className="info-box">
              <b>Simulated processing</b>
              <p>No files leave this prototype. Nothing is sent to an ERP or mailbox.</p>
            </div>
            <Button
              disabled={hasBlockingFileError || uploadStatus === "processing"}
              onClick={() => {
                setUploadStatus("processing");
                setReadingPhase(0);
                window.setTimeout(() => setReadingPhase(1), 650);
                window.setTimeout(() => setReadingPhase(2), 1300);
                setTimeout(() => {
                  setUploadStatus("done");
                  setReadingSummaryVisible(true);
                  const firstDocument = availableDocuments[0];
                  const firstField =
                    documentSamples[firstDocument.id].fields.find(
                      (field) => field.present !== false && field.confidence === "Review",
                    ) ||
                    documentSamples[firstDocument.id].fields.find(
                      (field) => field.present !== false,
                    )!;
                  setSelectedDocument(firstDocument.id);
                  setSelectedExtractionField(firstField.key);
                  setExtractionEditValue(extractionState[firstDocument.id][firstField.key].value);
                  navigate("extraction");
                  success(
                    billOfLadingMissing
                      ? `${availableDocuments.length} documents read; bill of lading is still missing`
                      : `${availableDocuments.length} documents read successfully`,
                  );
                }, 2000);
              }}
            >
              {readingButtonLabel}
            </Button>
            {hasBlockingFileError && (
              <small className="validation">
                {availableDocuments.length === 0
                  ? "Add at least one document to read."
                  : "Replace or remove files with errors before reading."}
              </small>
            )}
          </Card>
        </div>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Upload()}
    </div>
  );
}
