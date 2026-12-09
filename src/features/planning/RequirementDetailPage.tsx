import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { planningLeadTimes, planningOrderBy } from "../demo/data";
import { PageHeader } from "../shared/PageHeader";
import { useDemo, useRouteSelection } from "../demo/DemoStore";

/** The prototype's RequirementDetail view, moved unchanged onto the demo store. */
export function RequirementDetailPage() {
  const {
    scenario,
    selectedRequirementOrder,
    requirementOrigin,
    wasteApproved,
    needsRecalc,
    setNeedsRecalc,
    recalced,
    setRecalced,
    onHand,
    setProposal,
    setProposalQty,
    usageRecords,
    setSelectedRequirementOrder,
    available,
    activeRate,
    gross,
    supplierSupply,
    gap,
    usageRate,
    suggestedGross,
    suggestedGap,
    freshness,
    log,
    success,
    setView,
    navigate,
    reset,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);
  useRouteSelection("orderRef", (id) => ["SO-26041", "SO-26042", "SO-26043"].includes(id), setSelectedRequirementOrder);

  const RequirementDetail = () => {
    if (selectedRequirementOrder !== "SO-26041") {
      const isSteel = selectedRequirementOrder === "SO-26042";
      const detail = isSteel
        ? {
            customer: "Customer B",
            product: "20 chairs",
            material: "MAT-STEEL-KIT",
            usage: "1 kit per chair",
            net: "20 kits",
            gross: "20 kits",
            onHand: "25 kits",
            incoming: "None",
            usable: "25 kits",
            gap: "0 kits",
            date: "22 Nov 2026",
            lead: planningLeadTimes["MAT-STEEL-KIT"],
            orderBy: planningOrderBy["MAT-STEEL-KIT"],
            status: "Covered",
          }
        : {
            customer: "Customer C",
            product: "10 cushions",
            material: "MAT-FABRIC",
            usage: "5 m per cushion",
            net: "50 m",
            gross: "50 m",
            onHand: "35 m",
            incoming: "20 m · 21 Nov",
            usable: "55 m",
            gap: "0 m",
            date: "24 Nov 2026",
            lead: planningLeadTimes["MAT-FABRIC"],
            orderBy: planningOrderBy["MAT-FABRIC"],
            status: "Incoming dependency",
          };
      const detailDate =
        lang === "vi" ? (isSteel ? "22 tháng 11 năm 2026" : "24 tháng 11 năm 2026") : detail.date;
      const detailOrderBy =
        lang === "vi" ? (isSteel ? "15 tháng 11 năm 2026" : "27 tháng 6 năm 2026") : detail.orderBy;
      return (
        <>
          <PageHeader
            actions={
              <Button variant="secondary" onClick={() => setView(requirementOrigin)}>
                {lang === "vi"
                  ? requirementOrigin === "priorities"
                    ? "Quay lại ưu tiên"
                    : requirementOrigin === "shortages"
                      ? "Quay lại thiếu hụt"
                      : "Quay lại nhu cầu"
                  : `Back to ${
                      requirementOrigin === "priorities"
                        ? "priorities"
                        : requirementOrigin === "shortages"
                          ? "shortages"
                          : "requirements"
                    }`}
              </Button>
            }
          />
          <div className="calculation-grid">
            <Card>
              <span className="eyebrow">Confirmed demand</span>
              <strong className="big-number">{detail.product}</strong>
              <p>
                {detail.customer} · {detailDate}
              </p>
            </Card>
            <Card>
              <span className="eyebrow">Net BOM requirement</span>
              <strong className="big-number">{detail.net}</strong>
              <p>{detail.usage}</p>
            </Card>
            <Card>
              <span className="eyebrow">Supply by need date</span>
              <strong className="big-number">{detail.usable}</strong>
              <p>{detail.material}</p>
            </Card>
            <Card>
              <span className="eyebrow">Current gap</span>
              <strong className="big-number">{detail.gap}</strong>
              <p>{detail.status}</p>
            </Card>
          </div>
          <div className="detail-grid">
            <Card>
              <div className="section-head">
                <div>
                  <h3>Requirement calculation</h3>
                  <p>{selectedRequirementOrder} · confirmed production demand</p>
                </div>
                <Badge tone="green">No shortage</Badge>
              </div>
              <div className="calc-rows">
                <div>
                  <span>Order quantity</span>
                  <b>{detail.product}</b>
                </div>
                <div>
                  <span>BOM usage</span>
                  <b>{detail.usage}</b>
                </div>
                <div className="total">
                  <span>Gross material needed</span>
                  <b>{detail.gross}</b>
                </div>
              </div>
            </Card>
            <Card>
              <div className="section-head">
                <div>
                  <h3>Supply by need date</h3>
                  <p>{detailDate}</p>
                </div>
                <Badge tone={isSteel ? "green" : "amber"}>{detail.status}</Badge>
              </div>
              <div className="calc-rows">
                <div>
                  <span>On hand</span>
                  <b>{detail.onHand}</b>
                </div>
                <div>
                  <span>Confirmed incoming</span>
                  <b>{detail.incoming}</b>
                </div>
                <div className="total">
                  <span>Usable supply by date</span>
                  <b>{detail.usable}</b>
                </div>
              </div>
              {!isSteel && (
                <div className="late-supply">
                  <Icon name="clock" />
                  <div>
                    <b>Depends on the 20 m delivery on 21 Nov</b>
                    <p>The delivery is before the 24 Nov material need date.</p>
                  </div>
                </div>
              )}
            </Card>
          </div>
          <div className="action-footer">
            <div>
              <b>
                {lang === "vi"
                  ? `Thời gian cung ứng: ${detail.lead} ngày`
                  : `Lead time: ${detail.lead} calendar days`}
              </b>
              <p>
                {lang === "vi" ? "Ngày nên đặt" : "Suggested order-by"}: {detailOrderBy}
              </p>
            </div>
          </div>
        </>
      );
    }
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => setView(requirementOrigin)}>
              {lang === "vi"
                ? requirementOrigin === "priorities"
                  ? "Quay lại ưu tiên"
                  : requirementOrigin === "shortages"
                    ? "Quay lại thiếu hụt"
                    : "Quay lại nhu cầu"
                : `Back to ${
                    requirementOrigin === "priorities"
                      ? "priorities"
                      : requirementOrigin === "shortages"
                        ? "shortages"
                        : "requirements"
                  }`}
            </Button>
          }
        />
        {needsRecalc && !recalced && (
          <div className="alert warning">
            <Icon name="alert" />
            <div>
              <b>Approved parameter changed — recalculate</b>
              <p>
                Wastage rate v2 is approved. Current planning results are marked outdated until
                recalculated together.
              </p>
            </div>
            <Button
              onClick={() => {
                setRecalced(true);
                setNeedsRecalc(false);
                setProposalQty(gap);
                setProposal("draft");
                log(
                  "Recalculated dependent planning views",
                  "SO-26041",
                  "Material Planning",
                  "requirement-detail",
                  {
                    original: "178 panels · gap 98",
                    effective: `200 panels · gap ${200 - available}`,
                    reason: "Approved wastage rate v2",
                  },
                );
                success("Requirements, shortages and purchase suggestions recalculated");
              }}
            >
              Recalculate planning
            </Button>
          </div>
        )}{" "}
        {scenario === "Missing BOM" ? (
          <Empty
            title="BOM unavailable"
            body="A reliable requirement and purchase recommendation cannot be approved until the BOM is restored."
            action={<Button onClick={() => reset("Baseline")}>Restore baseline BOM</Button>}
          />
        ) : (
          <>
            <div className="calculation-grid">
              <Card>
                <span className="eyebrow">Demand</span>
                <strong className="big-number">
                  40 <small>tables</small>
                </strong>
                <p>4 MAT-OAK-PNL panels per table</p>
              </Card>
              <Card>
                <span className="eyebrow">Net BOM requirement</span>
                <strong className="big-number">
                  160 <small>panels</small>
                </strong>
                <p>40 × 4 panels</p>
              </Card>
              <Card>
                <span className="eyebrow">Gross requirement</span>
                <strong className="big-number">
                  {gross} <small>panels</small>
                </strong>
                <p>CEILING(160 ÷ (1 − {activeRate / 100}))</p>
              </Card>
              <Card>
                <span className="eyebrow">Current gap</span>
                <strong className="big-number danger-text">
                  {gap} <small>panels</small>
                </strong>
                <p>
                  {lang === "vi"
                    ? `${gross} nhu cầu − ${available + supplierSupply} nguồn cung sử dụng được`
                    : `${gross} need − ${available + supplierSupply} usable supply`}
                </p>
              </Card>
            </div>
            <div className="requirement-rate-comparison">
              {[
                {
                  title: "Current approved rate",
                  rate: activeRate,
                  grossNeed: gross,
                  currentGap: gap,
                },
                {
                  title: "Suggested rate",
                  rate: usageRate,
                  grossNeed: suggestedGross,
                  currentGap: suggestedGap,
                },
              ].map((rate) => (
                <Card key={rate.title} className="rate-option-card">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">{rate.title}</span>
                      <h2>{rate.rate}%</h2>
                    </div>
                    <Badge tone={rate.title === "Current approved rate" ? "green" : "amber"}>
                      {rate.title === "Current approved rate"
                        ? `v${wasteApproved ? 2 : 1}`
                        : `${usageRecords.length} records`}
                    </Badge>
                  </div>
                  <div className="calc-rows compact">
                    <div>
                      <span>Net BOM</span>
                      <b>160 panels</b>
                    </div>
                    <div>
                      <span>Loss allowance</span>
                      <b>{rate.grossNeed - 160} panels</b>
                    </div>
                    <div>
                      <span>Gross need</span>
                      <b>{rate.grossNeed} panels</b>
                    </div>
                    <div className="total">
                      <span>Gap</span>
                      <b className="danger-text">{rate.currentGap} panels</b>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            <div className="detail-grid">
              <Card>
                <div className="section-head">
                  <div>
                    <h3>Requirement calculation</h3>
                    <p>Nonrecoverable loss is a fraction of input, not a markup.</p>
                  </div>
                  <Badge tone="green">
                    {lang === "vi"
                      ? `Tỷ lệ đã phê duyệt v${wasteApproved ? 2 : 1} · ${activeRate}%`
                      : `Approved rate v${wasteApproved ? 2 : 1} · ${activeRate}%`}
                  </Badge>
                </div>
                <div className="calc-rows">
                  <div>
                    <span>Order quantity</span>
                    <b>40 tables</b>
                  </div>
                  <div>
                    <span>Net BOM</span>
                    <b>160 panels</b>
                  </div>
                  <div>
                    <span>Loss allowance</span>
                    <b>{gross - 160} panels</b>
                  </div>
                  <div className="total">
                    <span>Gross input needed</span>
                    <b>{gross} panels</b>
                  </div>
                </div>
                <button className="text-link" onClick={() => navigate("wastage-review")}>
                  View wastage evidence <Icon name="chevron" size={14} />
                </button>
              </Card>
              <Card>
                <div className="section-head">
                  <div>
                    <h3>Supply by need date</h3>
                    <p>{lang === "vi" ? "20 tháng 11 năm 2026" : "20 Nov 2026"}</p>
                  </div>
                  <Badge tone={freshness.includes("old") ? "amber" : "green"}>
                    {lang === "vi"
                      ? freshness.includes("old")
                        ? "Đã cũ 5 ngày"
                        : "18 tháng 11 · 08:40 SGT"
                      : freshness}
                  </Badge>
                </div>
                <div className="calc-rows">
                  <div>
                    <span>On hand</span>
                    <b>{onHand} panels</b>
                  </div>
                  <div>
                    <span>Reserved for other work</span>
                    <b>{lang === "vi" ? "−20 tấm" : "−20 panels"}</b>
                  </div>
                  <div>
                    <span>Supplier-confirmed by 20 Nov</span>
                    <b>+{supplierSupply} panels</b>
                  </div>
                  <div className="total">
                    <span>Usable supply</span>
                    <b>{available + supplierSupply} panels</b>
                  </div>
                </div>
                <div className="late-supply">
                  <Icon name="clock" />
                  <div>
                    <b>30 panels arriving 25 Nov are excluded</b>
                    <p>The confirmed date is after the 20 Nov material need date.</p>
                  </div>
                </div>
              </Card>
            </div>
            <div className="action-footer">
              <div>
                <b>{gap ? `${gap} panels remain uncovered` : "Material requirement covered"}</b>
                <p>
                  {lang === "vi"
                    ? `Thời gian cung ứng là ${planningLeadTimes["MAT-OAK-PNL"]} ngày. Ngày nên đặt là 22 tháng 8 năm 2026.`
                    : `Lead time is ${planningLeadTimes["MAT-OAK-PNL"]} calendar days. Suggested order-by was ${planningOrderBy["MAT-OAK-PNL"]}.`}
                </p>
              </div>
              <Button disabled={!gap} onClick={() => navigate("purchase-detail")}>
                Review purchase proposal
              </Button>
            </div>
          </>
        )}
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {RequirementDetail()}
    </div>
  );
}
