import { useState } from "react";
import { useNavigate } from "react-router";
import { viewTitles } from "../../app/access";
import { useT } from "../../i18n";
import { formatSgt } from "../../lib/time";
import { Button, Card, Empty, ErrorState, Icon, Skeleton } from "../../ui";
import { rowPath } from "../rowPath";
import { useNotifications } from "./api";

const FILTERS = ["All", "Unread", "AI Document", "Material"];

export function NotificationsPage() {
  const t = useT();
  const navigate = useNavigate();
  const { notifications, isPending, isError, refetch, markRead, markAllRead } = useNotifications();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const list = notifications.filter(
    (n) =>
      (filter === "All" ||
        (filter === "Unread" && !n.read) ||
        (n.source ?? "").includes(filter)) &&
      `${n.issue ?? ""}${n.object ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t(viewTitles.notifications)}</h1>
        </div>
        <div className="header-actions">
          <Button variant="secondary" onClick={() => void markAllRead().catch(() => undefined)}>
            {t("Mark all read")}
          </Button>
        </div>
      </div>
      <div className="toolbar">
        <div className="search">
          <Icon name="search" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search updates...")}
            aria-label={t("Search updates...")}
          />
        </div>
        <div className="filter-pills compact">
          {FILTERS.map((x) => (
            <button className={filter === x ? "active" : ""} onClick={() => setFilter(x)} key={x}>
              {t(x)}
            </button>
          ))}
        </div>
      </div>
      <Card className="notification-card">
        {isPending ? (
          <Skeleton lines={3} height={48} />
        ) : isError ? (
          <ErrorState
            title={t("Could not load this page")}
            body={t("Check your connection and try again.")}
            onRetry={() => void refetch()}
          />
        ) : list.length ? (
          list.map((n) => (
            <button
              className={`notice ${!n.read ? "unread" : ""}`}
              key={n.id}
              onClick={() => {
                if (!n.read) void markRead(n.id).catch(() => undefined);
                navigate(rowPath(n.view, n.object));
              }}
            >
              <span className="notice-icon">
                <Icon name={(n.source ?? "").startsWith("AI") ? "doc" : "box"} />
              </span>
              <div>
                <span>{t(n.source ?? "")}</span>
                <b>{t(n.issue ?? "")}</b>
                <p>
                  {n.object} · {formatSgt(n.created_at)}
                </p>
              </div>
              <Icon name="chevron" />
            </button>
          ))
        ) : (
          <Empty
            title={t("No matching notifications")}
            body={t("Try another filter or restore a baseline sample state.")}
          />
        )}
      </Card>
    </>
  );
}
