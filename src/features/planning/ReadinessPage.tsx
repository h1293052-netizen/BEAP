import { useRef } from "react";
import { readiness, shortageGap } from "../../domain/planning";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Field, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Readiness view, moved unchanged onto the demo store. */
export function ReadinessPage() {
  const {
    scenario,
    readinessQty,
    setReadinessQty,
    readinessReview,
    setReadinessReview,
    available,
    activeRate,
    gross,
    supplierSupply,
    gap,
    freshness,
    notify,
    log,
    success,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Readiness = () => {
    const quantityValid =
      Number.isFinite(readinessQty) && readinessQty > 0 && Number.isInteger(readinessQty);
    const leftoverStock = Math.max(0, available + supplierSupply - gross);
    const {
      needed,
      hours,
      matOk,
      capOk,
      moqOk: moq,
      ready,
      completable: complete,
    } = readiness({
      qty: readinessQty,
      perUnit: 4,
      hoursPerUnit: 0.5,
      capacityHours: scenario === "Insufficient capacity" ? 4 : 8,
      moq: 10,
      wastageRate: activeRate / 100,
      leftoverStock,
    });
    const gapWithExtra = shortageGap(gross + needed, available, supplierSupply);
    return (
      <>
        <PageHeader />
        <div className="readiness-layout">
          <Card>
            <div className="section-head">
              <div>
                <h3>What-if proposal</h3>
                <p>No customer order or stock movement is created.</p>
              </div>
              {readinessReview && <Badge tone="green">Sent for manager review</Badge>}
            </div>
            <Field label="Desired quantity">
              <div className="quantity-control">
                <button onClick={() => setReadinessQty((q) => Math.max(1, q - 1))}>−</button>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={readinessQty}
                  onChange={(e) => setReadinessQty(Number(e.target.value))}
                />
                <button onClick={() => setReadinessQty((q) => q + 1)}>+</button>
                <span>tables</span>
              </div>
            </Field>
            {!quantityValid && (
              <small className="validation">
                Desired quantity must be a positive whole number of tables.
              </small>
            )}
            <div className="quick-qty">
              <span>Try a scenario:</span>
              {[9, 10, 17].map((q) => (
                <button
                  className={readinessQty === q ? "active" : ""}
                  onClick={() => setReadinessQty(q)}
                  key={q}
                >
                  {q} tables
                </button>
              ))}
            </div>
            <div className="capacity-highlight">
              <span>Estimated from leftover stock</span>
              <strong>{complete} complete tables</strong>
              <small>
                FLOOR({leftoverStock} × (1 − {activeRate / 100}) ÷ 4) · other components assumed
                sufficient
              </small>
            </div>
            {leftoverStock === 0 && (
              <div className="alert warning">
                <Icon name="alert" />
                <div>
                  <b>No leftover stock: SO-26041 already needs all available panels.</b>
                </div>
              </div>
            )}
            <div className="shortage-effect">
              <span>Effect on shortages</span>
              <b>
                Oak gap: {gap} → {gapWithExtra} panels
              </b>
              <small>
                {needed} extra panels for this proposal increase the uncovered requirement by{" "}
                {gapWithExtra - gap} panels.
              </small>
            </div>
            <Button
              disabled={!ready || readinessReview}
              onClick={() => {
                setReadinessReview(true);
                log(
                  "Sent readiness preview for manager review",
                  "Readiness preview",
                  "Material Planning",
                  "readiness",
                  {
                    effective: `${readinessQty} tables`,
                    reason: "Materials, capacity and MOQ checks passed",
                  },
                );
                notify(
                  "Readiness preview available for manager review",
                  "Readiness preview",
                  "Material Planning",
                  "readiness",
                );
                success("Preview sent for review; no order was confirmed");
              }}
            >
              {readinessReview ? "Sent for review" : "Send for manager review"}
            </Button>
          </Card>
          <Card>
            <div className="readiness-result">
              <span className={`result-icon ${ready ? "ok" : "bad"}`}>
                <Icon name={ready ? "check" : "alert"} size={26} />
              </span>
              <div>
                <span>Preview result</span>
                <h2>
                  {!quantityValid
                    ? "Invalid quantity"
                    : ready
                      ? "Ready for manager review"
                      : "Not ready"}
                </h2>
                <p>
                  {ready
                    ? "All demo checks pass. This is not an order confirmation."
                    : "Resolve the failed checks before manager review."}
                </p>
              </div>
            </div>
            <div className="check-cards">
              <div className={matOk ? "pass" : "fail"}>
                <Icon name={matOk ? "check" : "alert"} />
                <div>
                  <span>Materials</span>
                  <b>
                    {needed} panels needed · {leftoverStock} left after SO-26041
                  </b>
                  <small>
                    {matOk
                      ? "Sufficient leftover stock"
                      : "SO-26041 consumes the available oak panels first"}
                  </small>
                </div>
              </div>
              <div className={capOk ? "pass" : "fail"}>
                <Icon name={capOk ? "check" : "alert"} />
                <div>
                  <span>Capacity</span>
                  <b>
                    {hours} hours needed · {scenario === "Insufficient capacity" ? 4 : 8} available
                  </b>
                  <small>19–20 Nov demo window</small>
                </div>
              </div>
              <div className={moq ? "pass" : "fail"}>
                <Icon name={moq ? "check" : "alert"} />
                <div>
                  <span>Minimum quantity</span>
                  <b>{readinessQty} proposed · 10 MOQ</b>
                  <small>{moq ? "MOQ met" : "Below 10-unit MOQ"}</small>
                </div>
              </div>
              <div className="pass">
                <Icon name="clock" />
                <div>
                  <span>Input freshness</span>
                  <b>{freshness}</b>
                  <small>Review if stock becomes stale</small>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Readiness()}
    </div>
  );
}
