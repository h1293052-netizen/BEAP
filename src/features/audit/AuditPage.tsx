import { Link, useSearchParams } from "react-router";
import { roleLabels, viewTitles } from "../../app/access";
import { useT } from "../../i18n";
import { formatSgt } from "../../lib/time";
import { Card, Empty, ErrorState, Icon, Skeleton } from "../../ui";
import { rowPath } from "../rowPath";
import { useAuditLog } from "./api";

export function AuditPage() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const object = params.get("object") ?? undefined;
  const q = useAuditLog({ object });
  const rows = q.data ?? [];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t(viewTitles.audit)}</h1>
        </div>
      </div>
      {object && (
        <div className="audit-object-filter" style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 12px" }}>
          <small>{t("Showing history for")}</small>
          <div className="filter-pills compact" style={{ margin: 0 }}>
            <button
              className="active"
              onClick={() => setParams({})}
              aria-label={t("Remove filter {object}", { object })}
            >
              {object} <span aria-hidden="true">×</span>
            </button>
          </div>
        </div>
      )}
      <Card>
        {q.isPending ? (
          <Skeleton lines={5} height={18} />
        ) : q.isError ? (
          <ErrorState
            title={t("Could not load this page")}
            body={t("Check your connection and try again.")}
            onRetry={() => void q.refetch()}
          />
        ) : rows.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("Time")}</th>
                  <th>{t("Actor / role")}</th>
                  <th>{t("Source feature")}</th>
                  <th>{t("Object")}</th>
                  <th>{t("Action")}</th>
                  <th>{t("Original → effective")}</th>
                  <th>{t("Reason")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td>{a.created_at ? formatSgt(a.created_at) : "—"}</td>
                    <td>
                      <b>{a.actor_name ?? "—"}</b>
                      <small>{a.actor_role ? t(roleLabels[a.actor_role]) : ""}</small>
                    </td>
                    <td>{t(a.feature ?? "")}</td>
                    <td>
                      <b>{a.object}</b>
                    </td>
                    <td>{t(a.action ?? "")}</td>
                    <td>
                      {a.original || "—"}{" "}
                      {a.effective && (
                        <>
                          → <b>{a.effective}</b>
                        </>
                      )}
                    </td>
                    <td>{a.reason || "—"}</td>
                    <td>
                      <Link
                        className="icon-btn"
                        to={rowPath(a.view, a.object)}
                        aria-label={t("Open {object}", { object: a.object ?? "" })}
                      >
                        <Icon name="chevron" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={t("No audit records match")}
            body={t("Try another source feature or clear the current search.")}
          />
        )}
      </Card>
    </>
  );
}
