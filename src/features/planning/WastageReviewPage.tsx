import { useRef } from "react";
import { grossRequirement, shortageGap } from "../../domain/planning";
import { useAutoTranslate } from "../../i18n";
import { Button, Card, Field, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's WastageReview view, moved unchanged onto the demo store. */
export function WastageReviewPage() {
  const {
    setWasteApproved,
    selectedWastageMaterial,
    setSelectedWastageMaterial,
    manualWasteRate,
    setManualWasteRate,
    draftWasteRates,
    setDraftWasteRates,
    setApprovedWasteRates,
    setNeedsRecalc,
    setRecalced,
    setProposal,
    setProposalQty,
    reason,
    setReason,
    available,
    usageTotals,
    wastageMaterials,
    selectedWastage,
    selectedEvidenceCount,
    selectedApprovedRate,
    manualRateNumber,
    manualRateValid,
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

  const WastageReview = () => {
    const selectedDraft = draftWasteRates[selectedWastageMaterial];
    const calculatedSuggestion = selectedEvidenceCount > 0 ? selectedWastage.suggestion : null;
    const reviewRate = selectedDraft !== null ? selectedDraft * 100 : calculatedSuggestion || 0;
    const evidence =
      selectedEvidenceCount === 0
        ? { input: 0, net: 0, loss: 0, unit: "panels" }
        : selectedWastageMaterial === "MAT-OAK-PNL"
          ? {
              input: usageTotals.input,
              net: usageTotals.net,
              loss: usageTotals.input - usageTotals.net,
              unit: "panels",
            }
          : selectedWastageMaterial === "MAT-STEEL-KIT"
            ? { input: 20, net: 20, loss: 0, unit: "kits" }
            : { input: 40, net: 38, loss: 2, unit: "m" };
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("wastage")}>
              Back to rates
            </Button>
          }
        />
        <div className="wastage-selector">
          <Field label="Material / batch scope">
            <select
              value={selectedWastageMaterial}
              onChange={(event) => {
                const materialId = event.target.value;
                const material = wastageMaterials.find((item) => item.id === materialId)!;
                setSelectedWastageMaterial(materialId);
                setManualWasteRate(
                  String(
                    draftWasteRates[materialId] !== null
                      ? draftWasteRates[materialId]! * 100
                      : material.suggestion,
                  ),
                );
                setReason("");
              }}
            >
              {wastageMaterials.map((material) => (
                <option value={material.id} key={material.id}>
                  {material.id} ·{" "}
                  {lang === "vi"
                    ? material.id === "MAT-OAK-PNL"
                      ? "Tấm gỗ sồi · sản xuất bàn gỗ sồi"
                      : material.id === "MAT-STEEL-KIT"
                        ? "Bộ thép · sản xuất ghế"
                        : "Vải · sản xuất đệm"
                    : material.label}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <span>Approved parameter</span>
            <b>{selectedApprovedRate}%</b>
          </div>
          <div>
            <span>Evidence records</span>
            <b>{selectedEvidenceCount}</b>
          </div>
        </div>
        {selectedEvidenceCount < 1 && (
          <div className="alert warning">
            <Icon name="alert" />
            <div>
              <b>No usage data for this material</b>
              <p>
                The material selector remains available so another eligible scope can be reviewed.
              </p>
            </div>
          </div>
        )}
        <div className="comparison-card">
          <div>
            <span>Current approved rate</span>
            <strong>{selectedApprovedRate}%</strong>
            <p>Current planning parameter</p>
          </div>
          <Icon name="chevron" size={28} />
          <div>
            <span>Calculated suggestion</span>
            <strong>{calculatedSuggestion === null ? "—" : `${calculatedSuggestion}%`}</strong>
            <p>
              {lang === "vi"
                ? `Dựa trên ${selectedEvidenceCount} bản ghi mẫu`
                : `Based on ${selectedEvidenceCount} sample records`}
            </p>
          </div>
        </div>
        <div className="detail-grid">
          <Card>
            <h3>Evidence calculation</h3>
            <div className="calc-rows">
              <div>
                <span>Total input</span>
                <b>
                  {evidence.input} {evidence.unit}
                </b>
              </div>
              <div>
                <span>Net in products</span>
                <b>
                  {evidence.net} {evidence.unit}
                </b>
              </div>
              <div>
                <span>Nonrecoverable loss</span>
                <b>
                  {evidence.loss} {evidence.unit}
                </b>
              </div>
              <div className="total">
                <span>Input-loss rate</span>
                <b>{calculatedSuggestion === null ? "—" : `${calculatedSuggestion}%`}</b>
              </div>
            </div>
            <p className="formula">
              {calculatedSuggestion === null
                ? "No calculation without usage evidence"
                : `(${evidence.input} − ${evidence.net}) ÷ ${evidence.input} = ${calculatedSuggestion}%`}
            </p>
            <div className="info-box">
              <b>Definition and assumptions</b>
              <p>
                {lang === "vi"
                  ? `Hao hụt là một phần của đầu vào. Bằng chứng chỉ áp dụng cho ${selectedWastageMaterial}.`
                  : `Loss is a fraction of input. Evidence is scoped to ${selectedWastageMaterial} only.`}
              </p>
            </div>
          </Card>
          <Card className="decision-card">
            <h3>Supervisor review</h3>
            <div className="rate-entry">
              <Field
                label="Manual proposed rate (%)"
                hint={
                  lang === "vi"
                    ? "Từ 0 đến dưới 100, tối đa hai chữ số thập phân. Được lưu dưới dạng phân số."
                    : "0 to less than 100, with up to two decimal places. Stored as a fraction."
                }
              >
                <input
                  type="number"
                  min="0"
                  max="99.99"
                  step="0.01"
                  value={manualWasteRate}
                  onChange={(event) => setManualWasteRate(event.target.value)}
                />
              </Field>
              {!manualRateValid && (
                <small className="validation">
                  Enter a percentage from 0 to below 100 with no more than two decimal places.
                </small>
              )}
              <div className="rate-compare">
                <span>
                  Calculated suggestion:{" "}
                  {calculatedSuggestion === null ? "No data" : `${calculatedSuggestion}%`}
                </span>
                <span>Manual draft: {manualRateValid ? `${manualRateNumber}%` : "Invalid"}</span>
              </div>
              {(canPlan || canApprovePlan) && (
                <Button
                  variant="secondary"
                  disabled={!manualRateValid}
                  onClick={() => {
                    setDraftWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: manualRateNumber / 100,
                    }));
                    log(
                      "Saved manual wastage-rate draft",
                      selectedWastageMaterial,
                      "Material Planning",
                      "wastage-review",
                      {
                        effective: `${manualRateNumber}% (${manualRateNumber / 100})`,
                        reason: "Manual review draft",
                      },
                    );
                    success(`${manualRateNumber}% saved as draft for ${selectedWastageMaterial}`);
                  }}
                >
                  Save manual draft
                </Button>
              )}
            </div>
            {canApprovePlan ? (
              <>
                <Field label="Reason for decision">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={
                      lang === "vi"
                        ? "Giải thích vì sao mẫu này hỗ trợ thay đổi…"
                        : "Explain why this sample supports the change…"
                    }
                  />
                </Field>
                <Button
                  disabled={!reason.trim() || selectedEvidenceCount < 1 || selectedDraft === null}
                  onClick={() => {
                    const approvedFraction = selectedDraft!;
                    const approvedPercent = approvedFraction * 100;
                    setApprovedWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: approvedFraction,
                    }));
                    setDraftWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: null,
                    }));
                    if (selectedWastageMaterial === "MAT-OAK-PNL") {
                      setWasteApproved(true);
                      setNeedsRecalc(true);
                      setRecalced(false);
                      setProposal("draft");
                      setProposalQty(
                        shortageGap(grossRequirement(160, approvedFraction), available, 0),
                      );
                    }
                    log(
                      "Approved manual wastage rate",
                      selectedWastageMaterial,
                      "Material Planning",
                      "wastage-review",
                      {
                        original: `${selectedApprovedRate}%`,
                        effective: `${approvedPercent}% (${approvedFraction})`,
                        reason,
                      },
                    );
                    if (selectedWastageMaterial === "MAT-OAK-PNL")
                      notify(
                        "New approved wastage rate requires recalculation",
                        "SO-26041",
                        "Material Planning",
                        "requirement-detail",
                      );
                    success(`${approvedPercent}% approved for ${selectedWastageMaterial}`);
                  }}
                >
                  {lang === "vi"
                    ? `Phê duyệt ${reviewRate}% làm phiên bản mới`
                    : `Approve ${reviewRate}% as new version`}
                </Button>
                {selectedDraft === null && selectedEvidenceCount > 0 && (
                  <small className="validation">Save the draft rate first, then approve it.</small>
                )}
                <Button
                  variant="secondary"
                  disabled={!reason.trim()}
                  onClick={() => {
                    setDraftWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: null,
                    }));
                    success("Draft rejected; approved rate remains unchanged");
                  }}
                >
                  Reject suggestion
                </Button>
              </>
            ) : (
              businessAction(
                "Minh can save a draft. Only Mai can approve or reject the selected parameter.",
              )
            )}
          </Card>
        </div>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {WastageReview()}
    </div>
  );
}
