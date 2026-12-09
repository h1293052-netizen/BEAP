import { useCallback, useRef, type ReactNode } from "react";
import { Navigate, Outlet, useLocation, type RouteObject } from "react-router";
import { AccountDisabled, AuthError, useAuth } from "../auth/AuthProvider";
import { LoginPage } from "../auth/LoginPage";
import { usePreferences } from "../prefs/PreferencesProvider";
import { useT } from "../i18n";
import { Empty, Skeleton } from "../ui";
import { allViews, canAccess, viewPaths, viewTitles, type View } from "./access";
import { AppShell } from "./AppShell";
import { ExplicitSignOutContext } from "./explicitSignOut";
import { LockedView } from "./LockedView";
import { PlaceholderPage } from "./PlaceholderPage";
import { AuditPage } from "../features/audit/AuditPage";
import { NotificationsPage } from "../features/notifications/NotificationsPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { ApprovalDetailPage } from "../features/approvals/ApprovalDetailPage";
import { ApprovalsPage } from "../features/approvals/ApprovalsPage";
import { CrosscheckDetailPage } from "../features/crosscheck/CrosscheckDetailPage";
import { CrosscheckQueuePage } from "../features/crosscheck/CrosscheckQueuePage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { DemoStoreProvider, useOptionalDemo } from "../features/demo/DemoStore";
import { ModalView } from "../features/demo/ModalView";
import { DocumentsPage } from "../features/documents/DocumentsPage";
import { ExtractionPage } from "../features/documents/ExtractionPage";
import { UploadPage } from "../features/documents/UploadPage";
import { PurchaseDetailPage } from "../features/planning/PurchaseDetailPage";
import { PurchasesPage } from "../features/planning/PurchasesPage";
import { PrioritiesPage } from "../features/planning/PrioritiesPage";
import { ReadinessPage } from "../features/planning/ReadinessPage";
import { ReportPage } from "../features/planning/ReportPage";
import { RequirementDetailPage } from "../features/planning/RequirementDetailPage";
import { RequirementsPage } from "../features/planning/RequirementsPage";
import { RequisitionDetailPage } from "../features/planning/RequisitionDetailPage";
import { RequisitionsPage } from "../features/planning/RequisitionsPage";
import { ShortagesPage } from "../features/planning/ShortagesPage";
import { StockPage } from "../features/planning/StockPage";
import { UsagePage } from "../features/planning/UsagePage";
import { WastagePage } from "../features/planning/WastagePage";
import { WastageReviewPage } from "../features/planning/WastageReviewPage";

function StatusScreen({ children }: { children: ReactNode }) {
  const { theme } = usePreferences();
  return (
    <div className={`app ${theme === "dark" ? "dark" : ""} login-shell`}>
      <div className="status-screen">{children}</div>
    </div>
  );
}

/**
 * Gate for every signed-in route. While the session loads it shows a skeleton;
 * a signed-out user (including one whose session just ended) goes to
 * `/login?next=<current path + search>`. An explicit sign-out (via
 * `useExplicitSignOut`) goes to plain `/login` instead.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, signOut } = useAuth();
  const location = useLocation();
  const explicit = useRef(false);
  const explicitSignOut = useCallback(async () => {
    explicit.current = true;
    await signOut();
  }, [signOut]);
  if (status === "loading")
    return (
      <StatusScreen>
        <Skeleton lines={4} height={18} />
      </StatusScreen>
    );
  if (status === "disabled")
    return (
      <StatusScreen>
        <AccountDisabled />
      </StatusScreen>
    );
  if (status === "error")
    return (
      <StatusScreen>
        <AuthError />
      </StatusScreen>
    );
  if (status === "signedOut") {
    if (explicit.current) return <Navigate to="/login" replace />;
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return (
    <ExplicitSignOutContext.Provider value={explicitSignOut}>
      {children}
    </ExplicitSignOutContext.Provider>
  );
}

/** Renders `children` only if the signed-in role may open `view`; otherwise the lock screen, in place. */
export function RequireView({ view, children }: { view: View; children: ReactNode }) {
  const { profile } = useAuth();
  if (!profile || !canAccess(profile.role, view)) return <LockedView view={view} />;
  return <>{children}</>;
}

/**
 * Demo-workspace users get the prototype's in-memory sample state (DemoStore)
 * around the whole shell, so its user menu can open Demo controls.
 */
function DemoWorkspace({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  if (profile?.workspace !== "demo") return <>{children}</>;
  return <DemoStoreProvider>{children}</DemoStoreProvider>;
}

/** The pages, plus the demo modals (inside `.app`, so they pick up the theme). */
function WorkspaceLayout() {
  const demo = useOptionalDemo();
  return (
    <>
      <Outlet />
      {demo && <ModalView />}
    </>
  );
}

/** What live-workspace users see on the screens that still run on sample data. */
function NotLiveYet({ view }: { view: View }) {
  const t = useT();
  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t(viewTitles[view])}</h1>
        </div>
      </div>
      <Empty
        title={t("Not set up yet")}
        body={t("This area is connected to live data in the next release.")}
      />
    </>
  );
}

/** A screen moved from the prototype: the demo page in the Demo workspace, else NotLiveYet. */
function DemoOnly({ view, page }: { view: View; page: ReactNode }) {
  const { profile } = useAuth();
  return profile?.workspace === "demo" ? <>{page}</> : <NotLiveYet view={view} />;
}

const demoPages: Partial<Record<View, ReactNode>> = {
  dashboard: <DashboardPage />,
  documents: <DocumentsPage />,
  upload: <UploadPage />,
  extraction: <ExtractionPage />,
  crosscheck: <CrosscheckQueuePage />,
  "crosscheck-detail": <CrosscheckDetailPage />,
  approvals: <ApprovalsPage />,
  "approval-detail": <ApprovalDetailPage />,
  stock: <StockPage />,
  requirements: <RequirementsPage />,
  "requirement-detail": <RequirementDetailPage />,
  shortages: <ShortagesPage />,
  priorities: <PrioritiesPage />,
  purchases: <PurchasesPage />,
  "purchase-detail": <PurchaseDetailPage />,
  usage: <UsagePage />,
  wastage: <WastagePage />,
  "wastage-review": <WastageReviewPage />,
  requisitions: <RequisitionsPage />,
  "requisition-detail": <RequisitionDetailPage />,
  readiness: <ReadinessPage />,
  report: <ReportPage />,
};

const pageFor = (view: View): ReactNode => {
  switch (view) {
    case "audit":
      return <AuditPage />;
    case "notifications":
      return <NotificationsPage />;
    case "settings":
      return <SettingsPage />;
    case "import":
      // Data import arrives in Task 12.
      return <PlaceholderPage view={view} />;
    default:
      return <DemoOnly view={view} page={demoPages[view]} />;
  }
};

export const appRoutes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  {
    element: (
      <RequireAuth>
        <DemoWorkspace>
          <AppShell />
        </DemoWorkspace>
      </RequireAuth>
    ),
    children: [
      {
        element: <WorkspaceLayout />,
        children: [
          ...allViews.map((view) => ({
            path: viewPaths[view],
            element: (
              <RequireView view={view} key={view}>
                {pageFor(view)}
              </RequireView>
            ),
          })),
          { path: "*", element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
];
