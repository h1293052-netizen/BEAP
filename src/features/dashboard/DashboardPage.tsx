import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Icon } from "../../ui";
import { auditTimeValue, demoDataDateLabel } from "../demo/data";
import { viInterface } from "../../i18n/viInterface";
import { PageHeader } from "../shared/PageHeader";
import type { View } from "../../app/access";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Dashboard view, moved unchanged onto the demo store. */
export function DashboardPage() {
  const {
    scenario,
    setModal,
    approval,
    audits,
    sentToCrosscheck,
    available,
    gross,
    gap,
    activeDocumentIds,
    extractionConfirmed,
    docOpen,
    dashboardDocLine,
    canAccessView,
    accessTooltip,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const DashboardAccessIcon = ({ target }: { target: View }) =>
    canAccessView(target) ? (
      <Icon name="chevron" size={14} />
    ) : (
      <span className="locked-link-icon" title={accessTooltip(target)}>
        <Icon name="lock" size={14} />
      </span>
    );

  const Dashboard = () => (
    <>
      <PageHeader
        actions={
          <Button onClick={() => setModal("demo")} variant="secondary">
            Demo controls
          </Button>
        }
      />
      <div className="demo-banner">
        <span>
          <b>Demo • Sample data</b> · {lang === "vi" ? viInterface[scenario] || scenario : scenario}
        </span>
        <span>
          {lang === "vi"
            ? "Ngày dữ liệu 18 tháng 11, 2026 · SGT"
            : `Data date ${demoDataDateLabel} · SGT`}
        </span>
      </div>
      <div className="feature-grid">
        <Card
          className="feature-card"
          onClick={() =>
            navigate(
              !(sentToCrosscheck || approval === "approved") && canAccessView("upload")
                ? "upload"
                : "documents",
            )
          }
        >
          <div className="feature-icon">
            <Icon name="doc" size={22} />
          </div>
          <div>
            <span className="eyebrow">Main feature 1</span>
            <h2>AI Document Checking</h2>
            <p>
              {sentToCrosscheck || approval === "approved"
                ? dashboardDocLine
                : activeDocumentIds.length === 0
                  ? lang === "vi"
                    ? "SO-1024 đang chờ chứng từ lô hàng"
                    : "SO-1024 is waiting for its shipment documents"
                  : lang === "vi"
                    ? `SO-1024 có ${activeDocumentIds.length} chứng từ lô hàng cần đọc và kiểm tra`
                    : `SO-1024 has ${activeDocumentIds.length} shipment documents to read and check`}
            </p>
            <span className="text-link">{lang === "vi" ? "Mở" : "Open"}</span>
          </div>
          <DashboardAccessIcon target="documents" />
        </Card>
        <Card
          className="feature-card"
          onClick={() => navigate(canAccessView("requirements") ? "requirements" : "stock")}
        >
          <div className="feature-icon green">
            <Icon name="box" size={22} />
          </div>
          <div>
            <span className="eyebrow">Main feature 2</span>
            <h2>Material Planning</h2>
            <p>{lang === "vi" ? "SO-26041 thiếu gỗ sồi" : "SO-26041 oak shortage"}</p>
          </div>
          <DashboardAccessIcon target={canAccessView("requirements") ? "requirements" : "stock"} />
        </Card>
      </div>
      <div className="metric-grid">
        <Card>
          <div className="metric-top">
            <span>Documents to review</span>
            <Badge
              tone={
                approval === "approved"
                  ? "green"
                  : approval === "pending"
                    ? "amber"
                    : sentToCrosscheck && docOpen === 0
                      ? "green"
                      : "amber"
              }
            >
              {approval === "approved"
                ? "Approved"
                : approval === "pending"
                  ? "Pending approval"
                  : sentToCrosscheck
                    ? "Sent to cross-check"
                    : "Needs attention"}
            </Badge>
          </div>
          <strong>{approval === "approved" ? 0 : sentToCrosscheck ? docOpen : 1}</strong>
          <p>{dashboardDocLine}</p>
          <div className="progress">
            <i style={{ width: sentToCrosscheck || extractionConfirmed ? "100%" : "75%" }} />
          </div>
          <button
            className="text-link"
            title={!canAccessView("documents") ? accessTooltip("documents") : undefined}
            onClick={() => navigate("documents")}
          >
            Open <DashboardAccessIcon target="documents" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Approval queue</span>
            <Badge>{approval === "pending" ? "1 item" : "0 items"}</Badge>
          </div>
          <strong>
            {scenario === "Empty approval queue" ? 0 : approval === "pending" ? 1 : 0}
          </strong>
          <p>awaiting shipping review</p>
          <div className="mini-list">
            <span>Prepared by Grace</span>
            <span>Independent check by Mr Lim</span>
          </div>
          <button
            className="text-link"
            title={!canAccessView("approvals") ? accessTooltip("approvals") : undefined}
            onClick={() => navigate("approvals")}
          >
            View approvals <DashboardAccessIcon target="approvals" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Oak panel shortage</span>
            <Badge tone={gap ? "red" : "green"}>{gap ? "At risk" : "Covered"}</Badge>
          </div>
          <strong>
            {gap}
            <small> panels</small>
          </strong>
          <p>needed by 20 Nov</p>
          <div className="bar-label">
            <span>Available {available}</span>
            <span>Need {gross}</span>
          </div>
          <div className="progress">
            <i style={{ width: `${Math.min(100, (available / gross) * 100)}%` }} />
          </div>
          <button
            className="text-link"
            title={
              !canAccessView("requirement-detail") ? accessTooltip("requirement-detail") : undefined
            }
            onClick={() => navigate("requirement-detail")}
          >
            View requirement <DashboardAccessIcon target="requirement-detail" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Stock freshness</span>
            <Badge tone={scenario === "Stale stock" ? "amber" : "green"}>
              {scenario === "Stale stock" ? "Stale" : "Current"}
            </Badge>
          </div>
          <strong>
            3<small> materials</small>
          </strong>
          <p>tracked in their own units</p>
          <div className="mini-list">
            <span>Oak panels · {available} available</span>
            <span>Steel kits · 25 available</span>
          </div>
          <button
            className="text-link"
            title={!canAccessView("stock") ? accessTooltip("stock") : undefined}
            onClick={() => navigate("stock")}
          >
            Open stock <DashboardAccessIcon target="stock" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Hours saved vs AI cost</span>
            <Badge>Demo figures</Badge>
          </div>
          <strong>
            {sentToCrosscheck ? "19.1" : "18.5"}
            <small> h saved</small>
          </strong>
          <p>
            {sentToCrosscheck
              ? "19.1 h saved this month · S$6.54 AI cost"
              : "18.5 h saved this month · S$6.40 AI cost"}
          </p>
          <div className="mini-list">
            <span>Demo figures</span>
            {sentToCrosscheck && (
              <span>SO-1024 · 42 s reading · 35 min saved · S$0.14 AI cost</span>
            )}
          </div>
        </Card>
      </div>
      <div className="dashboard-grid">
        <Card>
          <div className="section-head">
            <div>
              <h3>Planning priorities</h3>
              <p>Reviewable rules, not a guaranteed schedule</p>
            </div>
            <button
              className="text-link"
              title={!canAccessView("priorities") ? accessTooltip("priorities") : undefined}
              onClick={() => navigate("priorities")}
            >
              View all <DashboardAccessIcon target="priorities" />
            </button>
          </div>
          {[
            ["1", "SO-26041", "Oak tables", "20 Nov", "High material risk"],
            ["2", "SO-26042", "Steel chairs", "22 Nov", "Materials ready"],
            ["3", "SO-26043", "Cushions", "24 Nov", "Depends on incoming"],
          ].map((r) => (
            <div
              className="priority-row"
              key={r[1]}
              title={
                !canAccessView(r[1] === "SO-26041" ? "requirement-detail" : "requirements")
                  ? accessTooltip(r[1] === "SO-26041" ? "requirement-detail" : "requirements")
                  : undefined
              }
              onClick={() => navigate(r[1] === "SO-26041" ? "requirement-detail" : "requirements")}
            >
              <span className="rank">{r[0]}</span>
              <div>
                <b>
                  {r[1]} · {r[2]}
                </b>
                <small>
                  {r[3]} · {r[4]}
                </small>
              </div>
              <DashboardAccessIcon
                target={r[1] === "SO-26041" ? "requirement-detail" : "requirements"}
              />
            </div>
          ))}
        </Card>
        <Card>
          <div className="section-head">
            <div>
              <h3>Recent activity</h3>
              <p>Across both main features</p>
            </div>
            <button
              className="text-link"
              title={!canAccessView("audit") ? accessTooltip("audit") : undefined}
              onClick={() => navigate("audit")}
            >
              Audit log <DashboardAccessIcon target="audit" />
            </button>
          </div>
          {[...audits]
            .sort((a, b) => auditTimeValue(b.time) - auditTimeValue(a.time))
            .slice(0, 4)
            .map((a, i) => (
              <button
                className="activity activity-link"
                key={`${a.time}-${i}`}
                title={!canAccessView(a.view) ? accessTooltip(a.view) : undefined}
                onClick={() => navigate(a.view)}
              >
                <span
                  className={a.feature.startsWith("AI") ? "activity-dot amber" : "activity-dot"}
                />
                <div>
                  {a.action === "SO-1024 sent to cross-check" ? (
                    <>
                      <b>
                        {a.action} · {a.actor}
                      </b>
                      <p>{a.feature}</p>
                    </>
                  ) : (
                    <>
                      <b>{a.action}</b>
                      <p>
                        {a.object} · {a.actor}
                      </p>
                    </>
                  )}
                  <small>{a.time}</small>
                </div>
                <DashboardAccessIcon target={a.view} />
              </button>
            ))}
        </Card>
      </div>
    </>
  );

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Dashboard()}
    </div>
  );
}
