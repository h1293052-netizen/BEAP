import { useCallback, useRef, type ReactNode } from "react";
import { Navigate, useLocation, type RouteObject } from "react-router";
import { AccountDisabled, AuthError, useAuth } from "../auth/AuthProvider";
import { LoginPage } from "../auth/LoginPage";
import { usePreferences } from "../prefs/PreferencesProvider";
import { Skeleton } from "../ui";
import { allViews, canAccess, viewPaths, type View } from "./access";
import { AppShell } from "./AppShell";
import { ExplicitSignOutContext } from "./explicitSignOut";
import { LockedView } from "./LockedView";
import { PlaceholderPage } from "./PlaceholderPage";
import { AuditPage } from "../features/audit/AuditPage";
import { NotificationsPage } from "../features/notifications/NotificationsPage";
import { SettingsPage } from "../features/settings/SettingsPage";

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

/** Screens that have moved in; every other view renders a placeholder until Tasks 11–12. */
const pageFor = (view: View): ReactNode => {
  switch (view) {
    case "audit":
      return <AuditPage />;
    case "notifications":
      return <NotificationsPage />;
    case "settings":
      return <SettingsPage />;
    default:
      return <PlaceholderPage view={view} />;
  }
};

export const appRoutes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  {
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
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
];
