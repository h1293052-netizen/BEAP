import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { useExplicitSignOut } from "./explicitSignOut";
import { useOptionalDemo } from "../features/demo/DemoStore";
import { useUnreadCount } from "../features/notifications/useUnreadCount";
import { useT } from "../i18n";
import { usePreferences, type TextSize } from "../prefs/PreferencesProvider";
import { Icon } from "../ui";
import {
  canAccess,
  pathFor,
  roleLabels,
  viewForPath,
  viewTitles,
  type AppRole,
  type View,
} from "./access";

type NavItem = [label: string, view: View];
type NavSection = {
  label: string;
  icon: string;
  collapsible?: boolean;
  items?: NavItem[];
  groups?: Array<{ label: string; items: NavItem[] }>;
};

/** The prototype's `navSections`, plus Data import (admin only). */
const navSections: NavSection[] = [
  { label: "Dashboard", icon: "home", items: [["Dashboard", "dashboard"]] },
  {
    label: "AI Document Checking",
    icon: "doc",
    collapsible: true,
    items: [
      ["Shipments & Documents", "documents"],
      ["Cross-check", "crosscheck"],
      ["Approvals", "approvals"],
    ],
  },
  {
    label: "Material Planning",
    icon: "box",
    collapsible: true,
    groups: [
      {
        label: "Stock & planning",
        items: [
          ["Stock", "stock"],
          ["Material requirements", "requirements"],
          ["Shortages", "shortages"],
          ["Production priorities", "priorities"],
          ["Purchase suggestions", "purchases"],
        ],
      },
      {
        label: "Usage & readiness",
        items: [
          ["Production usage", "usage"],
          ["Wastage rates", "wastage"],
          ["Material requisitions", "requisitions"],
          ["Production readiness", "readiness"],
          ["Wastage report", "report"],
        ],
      },
    ],
  },
  {
    label: "Support",
    icon: "bell",
    items: [
      ["Notifications", "notifications"],
      ["Audit Logs", "audit"],
      ["Data import", "import"],
    ],
  },
];

/**
 * The prototype's `visibleNavSections`: drop items the role
 * can't open, then empty groups, then empty sections.
 */
export function visibleNavSections(role: AppRole): NavSection[] {
  const allowed = (items: NavItem[]) => items.filter(([, view]) => canAccess(role, view));
  return navSections
    .map((section) => ({
      ...section,
      items: section.items && allowed(section.items),
      groups: section.groups
        ?.map((g) => ({ ...g, items: allowed(g.items) }))
        .filter((g) => g.items.length > 0),
    }))
    .filter((s) => (s.items?.length ?? 0) > 0 || (s.groups?.length ?? 0) > 0);
}

const supportIcon: Partial<Record<View, string>> = {
  notifications: "bell",
  audit: "log",
  import: "upload",
};

const textSizeOptions: Array<{ value: TextSize; label: string; percent: string }> = [
  { value: "small", label: "Small", percent: "90%" },
  { value: "default", label: "Default", percent: "100%" },
  { value: "large", label: "Large", percent: "115%" },
  { value: "extra-large", label: "Extra large", percent: "130%" },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

/** Close a popover on outside pointer-down or Escape. */
function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}

export function AppShell() {
  const t = useT();
  const { profile } = useAuth();
  const signOut = useExplicitSignOut();
  const { lang, theme, textSize, update } = usePreferences();
  const unread = useUnreadCount();
  const demo = useOptionalDemo();
  const location = useLocation();
  const role: AppRole = profile?.role ?? "shipping_staff";
  const currentView = viewForPath(location.pathname);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [textMenuOpen, setTextMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const textMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const closeTextMenu = useCallback(() => setTextMenuOpen(false), []);
  const closeUserMenu = useCallback(() => setUserMenuOpen(false), []);
  useDismiss(textMenuRef, textMenuOpen, closeTextMenu);
  useDismiss(userMenuRef, userMenuOpen, closeUserMenu);

  // Any navigation closes the drawer and menus.
  useEffect(() => {
    setDrawerOpen(false);
    setTextMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const renderItem = ([label, view]: NavItem, section: NavSection) => {
    const isRoot = section.label === "Dashboard";
    const isSupport = section.label === "Support";
    return (
      <NavLink
        key={view}
        to={pathFor(view)}
        end={view === "dashboard"}
        className={({ isActive }) =>
          [isActive ? "active" : "", isRoot ? "root-link" : ""].filter(Boolean).join(" ")
        }
      >
        {isRoot && <Icon name="home" />}
        {isSupport && <Icon name={supportIcon[view] ?? "log"} />}
        <span>{t(label)}</span>
        {view === "notifications" && unread > 0 && <em>{unread}</em>}
      </NavLink>
    );
  };

  const name = profile?.display_name ?? "";

  return (
    <div className={`app ${theme === "dark" ? "dark" : ""}`}>
      <aside id="app-sidebar" className={`sidebar ${drawerOpen ? "open" : ""}`}>
        <Link className="brand" to={pathFor("dashboard")} aria-label={t("Koda · Go to Dashboard")}>
          <span className="koda-wordmark" aria-hidden="true">
            KODΛ
          </span>
          <small>KodaFlow · {t("Operations workspace")}</small>
        </Link>
        {profile?.workspace === "demo" && (
          <div className="sample-chip">
            {t("Demo")} <span /> {t("Sample data")}
          </div>
        )}
        <nav aria-label={t("Main menu")}>
          {visibleNavSections(role).map((section) => {
            const isExpanded = expanded[section.label] ?? true;
            return (
              <div className="nav-section" key={section.label}>
                {section.label === "Support" && <div className="nav-divider" />}
                {section.collapsible && (
                  <button
                    type="button"
                    className="nav-parent"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpanded((e) => ({ ...e, [section.label]: !isExpanded }))
                    }
                  >
                    <Icon name={section.icon} />
                    <span>{t(section.label)}</span>
                    <Icon name="chevron" size={14} />
                  </button>
                )}
                {isExpanded &&
                  (section.groups
                    ? section.groups.map((g) => (
                        <div key={g.label}>
                          <div className="nav-group-label">{t(g.label)}</div>
                          {g.items.map((it) => renderItem(it, section))}
                        </div>
                      ))
                    : section.items?.map((it) => renderItem(it, section)))}
              </div>
            );
          })}
        </nav>
        <NavLink
          to={pathFor("settings")}
          className={({ isActive }) => `settings-link ${isActive ? "active" : ""}`}
        >
          <Icon name="gear" />
          <span>{t("Settings")}</span>
        </NavLink>
      </aside>
      {drawerOpen && (
        <div className="drawer-backdrop" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
      )}
      <div className="workspace">
        <header className="topbar">
          <button
            type="button"
            className="menu-toggle"
            aria-label={t("Open menu")}
            aria-expanded={drawerOpen}
            aria-controls="app-sidebar"
            onClick={() => setDrawerOpen((o) => !o)}
          >
            <Icon name="menu" />
          </button>
          <div className="breadcrumbs">
            <Link to={pathFor("dashboard")}>{t("Dashboard")}</Link>
            {currentView && currentView !== "dashboard" && (
              <>
                <Icon name="chevron" size={13} />
                <span>{t(viewTitles[currentView])}</span>
              </>
            )}
          </div>
          <div className="top-actions">
            <div className="text-size-control" ref={textMenuRef}>
              <button
                type="button"
                className="text-size-trigger"
                aria-label={t("Text size")}
                aria-haspopup="menu"
                aria-expanded={textMenuOpen}
                onClick={() => {
                  setUserMenuOpen(false);
                  setTextMenuOpen((o) => !o);
                }}
              >
                Aa
              </button>
              {textMenuOpen && (
                <div className="text-size-menu" role="menu" aria-label={t("Text size")}>
                  <b aria-hidden="true">{t("Text size")}</b>
                  {textSizeOptions.map((option) => (
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={textSize === option.value}
                      className={textSize === option.value ? "selected" : ""}
                      key={option.value}
                      onClick={() => {
                        void update({ textSize: option.value });
                        setTextMenuOpen(false);
                      }}
                    >
                      <span>
                        {t(option.label)} ({option.percent})
                      </span>
                      {textSize === option.value && <Icon name="check" size={14} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="language"
              aria-label={t("Language: {lang}", { lang: lang === "en" ? "EN" : "VI" })}
              onClick={() => {
                setTextMenuOpen(false);
                setUserMenuOpen(false);
                void update({ lang: lang === "en" ? "vi" : "en" });
              }}
            >
              {lang === "en" ? "EN" : "VI"}
              <Icon name="chevron" size={12} />
            </button>
            <Link className="bell" to={pathFor("notifications")} aria-label={t("Notifications")}>
              <Icon name="bell" />
              {unread > 0 && <i>{unread}</i>}
            </Link>
            <div className="user-menu-control" ref={userMenuRef}>
              <button
                type="button"
                className="user-menu"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => {
                  setTextMenuOpen(false);
                  setUserMenuOpen((o) => !o);
                }}
              >
                <span className="avatar" aria-hidden="true">
                  {initials(name)}
                </span>
                <span>
                  <b>{name}</b>
                  <small>{t(roleLabels[role])}</small>
                </span>
                <Icon name="chevron" size={13} />
              </button>
              {userMenuOpen && (
                <div className="user-dropdown" role="menu">
                  {demo && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        demo.setModal("demo");
                      }}
                    >
                      {t("Demo controls")}
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      void signOut();
                    }}
                  >
                    {t("Sign out")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
