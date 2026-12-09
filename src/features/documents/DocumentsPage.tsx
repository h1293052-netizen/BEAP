import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { documentSamples, documents, shipmentFileNames } from "../demo/data";
import { PageHeader } from "../shared/PageHeader";
import { Searchbar } from "../shared/Searchbar";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Documents view, moved unchanged onto the demo store. */
export function DocumentsPage() {
  const {
    search,
    setSearch,
    filter,
    setFilter,
    extractionState,
    setSelectedDocument,
    setSelectedExtractionField,
    setExtractionEditValue,
    approval,
    sentToCrosscheck,
    role,
    scenarioHasNoFiles,
    activeDocumentIds,
    missingDocument,
    fieldConfidence,
    extractionConfirmed,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Documents = () => {
    const currentReviewStep = scenarioHasNoFiles
      ? 1
      : approval === "pending" || approval === "approved"
        ? 4
        : sentToCrosscheck
          ? 3
          : 2;
    const documentStatus = missingDocument
      ? "Missing document"
      : approval === "approved"
        ? "Approved"
        : approval === "pending"
          ? "Pending approval"
          : extractionConfirmed
            ? "Ready to cross-check"
            : "Under review";
    const matchesDocuments =
      (filter === "All" || filter === documentStatus) &&
      `SO-1024 Customer A CI-1024 PL-1024 BL-1024 DN-1024`
        .toLowerCase()
        .includes(search.toLowerCase());
    return (
      <>
        <PageHeader
          actions={
            role !== "Mr Lim" ? (
              <Button icon="upload" onClick={() => navigate("upload")}>
                Add documents
              </Button>
            ) : undefined
          }
        />
        <Searchbar
          placeholder="Search shipment, customer or document..."
          options={[
            "All",
            "Missing document",
            "Under review",
            "Ready to cross-check",
            "Pending approval",
            "Approved",
          ]}
        />
        <Card>
          {matchesDocuments ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Shipment / order</th>
                    <th>Customer</th>
                    <th>Documents</th>
                    <th>Review progress</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("extraction")}>
                    <td>
                      <b>SO-1024</b>
                      <small>120 × DT-OAK-180</small>
                    </td>
                    <td>Customer A</td>
                    <td>
                      {lang === "vi"
                        ? `Đã nhận ${activeDocumentIds.length} trên 4 tệp`
                        : `${activeDocumentIds.length} of 4 files received`}
                    </td>
                    <td>
                      <div className="inline-progress">
                        <i
                          style={{
                            width: scenarioHasNoFiles ? "0%" : extractionConfirmed ? "100%" : "75%",
                          }}
                        />
                      </div>
                      <small>
                        {scenarioHasNoFiles
                          ? "Not started"
                          : extractionConfirmed
                            ? "Extraction confirmed"
                            : "Fields to verify"}
                      </small>
                    </td>
                    <td>
                      <Badge
                        tone={
                          documentStatus === "Approved"
                            ? "green"
                            : documentStatus === "Missing document"
                              ? "red"
                              : documentStatus === "Under review"
                                ? "amber"
                                : "neutral"
                        }
                      >
                        {documentStatus}
                      </Badge>
                    </td>
                    <td>
                      <button className="icon-btn">
                        <Icon name="chevron" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No shipment records match"
              body="No shipment has this status and search combination."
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
        {matchesDocuments && (
          <div className="detail-grid">
            <Card>
              <div className="section-head">
                <div>
                  <h3>SO-1024 document set</h3>
                  <p>AI-extracted fields are checked against each original document.</p>
                </div>
                <Badge>{activeDocumentIds.length} source documents</Badge>
              </div>
              {documents.map((d, i) => {
                const isMissing = !activeDocumentIds.includes(d.id);
                const needsCheck = (documentSamples[d.id]?.fields || []).some(
                  (field) =>
                    field.present !== false &&
                    fieldConfidence(d.id, field) === "Review" &&
                    !extractionState[d.id]?.[field.key]?.confirmed,
                );
                return (
                  <div
                    className="doc-row"
                    key={d.id}
                    onClick={() => {
                      if (isMissing) return;
                      const firstField =
                        documentSamples[d.id].fields.find((field) => field.present !== false) ||
                        documentSamples[d.id].fields[0];
                      setSelectedDocument(d.id);
                      setSelectedExtractionField(firstField.key);
                      setExtractionEditValue(extractionState[d.id][firstField.key].value);
                      navigate("extraction");
                    }}
                  >
                    <div className="file-icon">
                      {(shipmentFileNames[d.id] || "x.pdf").split(".").pop()!.toUpperCase()}
                    </div>
                    <div>
                      <b>{d.id}</b>
                      <p>{d.type}</p>
                    </div>
                    <span>
                      {isMissing ? (
                        <Badge tone="red">Missing</Badge>
                      ) : (
                        <Badge tone={needsCheck ? "amber" : "green"}>
                          {needsCheck ? "Needs check" : "Confirmed"}
                        </Badge>
                      )}
                    </span>
                    <Icon name="chevron" size={16} />
                  </div>
                );
              })}
            </Card>
            <Card>
              <h3>Review progress</h3>
              <div className="steps">
                <div className={`step ${currentReviewStep === 1 ? "active" : ""}`}>
                  <i>1</i>
                  <div>
                    <b>Documents received</b>
                    <p>
                      {scenarioHasNoFiles
                        ? lang === "vi"
                          ? "Đã nhận 0 trên 4 tệp"
                          : "0 of 4 files received"
                        : missingDocument
                          ? `${missingDocument.id} missing`
                          : "Four source files available"}
                    </p>
                  </div>
                </div>
                <div className={`step ${currentReviewStep === 2 ? "active" : ""}`}>
                  <i>2</i>
                  <div>
                    <b>Extraction review</b>
                    <p>
                      {scenarioHasNoFiles
                        ? "Not started"
                        : extractionConfirmed
                          ? "Required fields confirmed"
                          : "Uncertain fields need verification"}
                    </p>
                  </div>
                </div>
                <div className={`step ${currentReviewStep === 3 ? "active" : ""}`}>
                  <i>3</i>
                  <div>
                    <b>Cross-check</b>
                    <p>
                      {scenarioHasNoFiles
                        ? "Not started"
                        : sentToCrosscheck
                          ? "Ready for cross-check"
                          : "Next after extraction review"}
                    </p>
                  </div>
                </div>
                <div className={`step ${currentReviewStep === 4 ? "active" : ""}`}>
                  <i>4</i>
                  <div>
                    <b>Department approval</b>
                    <p>{scenarioHasNoFiles ? "Not started" : "Shipping department decision"}</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Documents()}
    </div>
  );
}
