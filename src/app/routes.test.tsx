import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state = {
    session: null as null | { user: { id: string; email: string } },
    profile: null as null | Record<string, unknown>,
    listener: null as null | ((event: string, session: unknown) => void),
    profileError: false,
    gate: null as null | Promise<void>,
  };
  const auth = {
    getSession: vi.fn(async () => ({ data: { session: state.session } })),
    onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
      state.listener = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(async () => {
      state.session = null;
      return { error: null };
    }),
  };
  // log_action returns a row id; the unread count is 0 (nothing unread).
  const rpc = vi.fn(async (fn: string) => ({ data: fn === "unread_notification_count" ? 0 : 1, error: null }));
  const from = vi.fn(() => {
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = () => chain;
    chain.update = () => chain;
    chain.order = () => chain;
    chain.maybeSingle = async () => {
      if (state.gate) await state.gate;
      if (state.profileError) return { data: null, error: { message: "network" } };
      return { data: state.profile, error: null };
    };
    chain.then = (resolve: (v: unknown) => void) => resolve({ data: null, error: null });
    return chain;
  });
  const channel = vi.fn(() => {
    const ch = { on: vi.fn(() => ch), subscribe: vi.fn(() => ch) };
    return ch;
  });
  return { state, auth, rpc, from, channel };
});

vi.mock("../lib/supabase", () => ({
  supabase: { auth: h.auth, rpc: h.rpc, from: h.from, channel: h.channel, removeChannel: vi.fn() },
}));

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "../ui";
import { AuthProvider } from "../auth/AuthProvider";
import { PreferencesProvider } from "../prefs/PreferencesProvider";
import { appRoutes } from "./routes";

const profileFor = (role: string, display_name = "Minh", extra: Record<string, unknown> = {}) => ({
  id: "u1",
  workspace: "demo",
  display_name,
  role,
  lang: "en",
  theme: "light",
  text_size: "default",
  notify_activity: true,
  notify_planning: true,
  weekly_email: false,
  disabled: false,
  created_at: "2026-01-01T00:00:00Z",
  ...extra,
});

function renderAt(path: string) {
  window.history.replaceState(null, "", path);
  const router = createBrowserRouter(appRoutes);
  const utils = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider>
        <PreferencesProvider>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </PreferencesProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router };
}

const signInAs = (role: string, display_name?: string, extra?: Record<string, unknown>) => {
  h.state.session = { user: { id: "u1", email: "user@kodaflow.demo" } };
  h.state.profile = profileFor(role, display_name, extra);
};

const initialWidth = window.innerWidth;
afterEach(() => {
  window.innerWidth = initialWidth;
});

beforeEach(() => {
  h.state.session = null;
  h.state.profile = null;
  h.state.listener = null;
  h.state.profileError = false;
  h.state.gate = null;
  localStorage.clear();
  vi.clearAllMocks();
});

describe("RequireAuth", () => {
  it("sends signed-out users to /login with next", async () => {
    renderAt("/planning/requirements?order=SO-26041");
    await screen.findByRole("heading", { name: "Sign in" });
    expect(window.location.pathname).toBe("/login");
    expect(window.location.search).toBe(
      "?next=" + encodeURIComponent("/planning/requirements?order=SO-26041"),
    );
  });

  it("shows a skeleton while loading", async () => {
    let open!: () => void;
    h.state.gate = new Promise((r) => (open = r));
    signInAs("planner");
    const { container } = renderAt("/planning/stock");
    await waitFor(() => expect(container.querySelector("[aria-busy='true']")).not.toBeNull());
    await act(async () => open());
    await screen.findByRole("heading", { name: "Stock" });
  });

  it("redirects to /login?next= when the session ends on a protected path", async () => {
    signInAs("planner");
    renderAt("/planning/stock");
    await screen.findByRole("heading", { name: "Stock" });
    act(() => h.state.listener!("SIGNED_OUT", null));
    await screen.findByRole("heading", { name: "Sign in" });
    expect(window.location.pathname + window.location.search).toBe(
      "/login?next=%2Fplanning%2Fstock",
    );
  });

  it("shows the disabled screen for a disabled account", async () => {
    signInAs("planner", "Minh", { disabled: true });
    renderAt("/planning/stock");
    expect(await screen.findByText("Account disabled")).toBeInTheDocument();
  });

  it("shows the error screen when the profile cannot load", async () => {
    signInAs("planner");
    h.state.profileError = true;
    renderAt("/planning/stock");
    expect(await screen.findByText("Could not load your account")).toBeInTheDocument();
  });
});

describe("LoginPage when already signed in", () => {
  it("redirects to a safe next", async () => {
    signInAs("planner");
    renderAt("/login?next=%2Fplanning%2Fstock");
    await screen.findByRole("heading", { name: "Stock" });
    expect(window.location.pathname).toBe("/planning/stock");
    expect(screen.queryByRole("heading", { name: "Sign in" })).toBeNull();
  });

  it("falls back to / for a missing or unsafe next", async () => {
    signInAs("planner");
    renderAt("/login?next=%2F%2Fevil.example");
    await screen.findByRole("heading", { name: "Dashboard" });
    expect(window.location.pathname).toBe("/");
  });
});

describe("RequireView", () => {
  it("shows the lock screen naming Shipping head and stays on /approvals", async () => {
    signInAs("planner");
    renderAt("/approvals");
    expect(await screen.findByText("You don't have access to this page")).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(within(main).getByText(/Shipping head/)).toBeInTheDocument();
    // Give any redirect a chance to happen.
    await act(async () => new Promise((r) => setTimeout(r, 20)));
    expect(window.location.pathname).toBe("/approvals");
    expect(screen.getByText("You don't have access to this page")).toBeInTheDocument();
  });

  it("demo users are told which role to sign in as", async () => {
    signInAs("planner");
    renderAt("/audit");
    expect(await screen.findByText("Sign in as Planning supervisor to open this.")).toBeInTheDocument();
  });

  it("live users are told who the page is for, not to sign in as someone else", async () => {
    signInAs("planner", "Minh", { workspace: "live" });
    renderAt("/audit");
    expect(await screen.findByText("This page is for Planning supervisor.")).toBeInTheDocument();
    expect(screen.queryByText(/Sign in as/)).toBeNull();
  });

  it("tells shipping staff they can't approve their own check", async () => {
    signInAs("shipping_staff", "Grace");
    renderAt("/approvals/SO-1024");
    expect(await screen.findByText("You can't approve your own check")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Back to cross-check/ }));
    // The demo store returns to the current issue's results.
    await waitFor(() => expect(window.location.pathname).toBe("/crosscheck/qty"));
  });

  it("renders the page when the role has access", async () => {
    signInAs("shipping_head", "Mr Lim");
    renderAt("/approvals/SO-1024");
    expect(await screen.findByRole("heading", { name: "Approval detail" })).toBeInTheDocument();
    expect(screen.queryByText("You don't have access to this page")).toBeNull();
  });

  it("redirects unknown paths to the dashboard", async () => {
    signInAs("planner");
    renderAt("/no/such/page");
    await screen.findByRole("heading", { name: "Dashboard" });
    expect(window.location.pathname).toBe("/");
  });
});

describe("Workspaces", () => {
  it("shows the moved demo screen to a demo-workspace user", async () => {
    signInAs("planner");
    renderAt("/planning/requirements/SO-26041");
    await screen.findByRole("heading", { name: "Requirement detail" });
    expect(
      screen.getByText("SO-26041 · 40 oak tables · Material needed 20 Nov 2026"),
    ).toBeInTheDocument();
  });

  it("selects the record named in a pasted detail address", async () => {
    signInAs("planner");
    renderAt("/planning/requirements/SO-26042");
    expect(
      await screen.findByText("SO-26042 · 20 chairs · Material needed 22 Nov 2026"),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/planning/requirements/SO-26042");
  });

  it("replaces an unknown record in the address with the current one", async () => {
    signInAs("planner");
    renderAt("/planning/requirements/SO-9999");
    await waitFor(() => expect(window.location.pathname).toBe("/planning/requirements/SO-26041"));
  });

  it("shows live-workspace users the not-set-up state on sample-data screens", async () => {
    signInAs("planner", "Minh", { workspace: "live" });
    renderAt("/planning/stock");
    await screen.findByRole("heading", { name: "Stock" });
    expect(screen.getByText("Not set up yet")).toBeInTheDocument();
    expect(
      screen.getByText("This area is connected to live data in the next release."),
    ).toBeInTheDocument();
  });
});

describe("AppShell", () => {
  // The prototype's visibleNavSections for each role.
  const visibleNav: Array<[string, string, string[]]> = [
    [
      "shipping_staff",
      "Grace",
      ["Dashboard", "Shipments & Documents", "Cross-check", "Notifications", "Audit Logs"],
    ],
    [
      "shipping_head",
      "Mr Lim",
      [
        "Dashboard",
        "Shipments & Documents",
        "Cross-check",
        "Approvals",
        "Notifications",
        "Audit Logs",
      ],
    ],
    [
      "planner",
      "Minh",
      [
        "Dashboard",
        "Stock",
        "Material requirements",
        "Shortages",
        "Production priorities",
        "Purchase suggestions",
        "Production usage",
        "Material requisitions",
        "Production readiness",
        "Notifications",
      ],
    ],
    [
      "planning_supervisor",
      "Mai",
      [
        "Dashboard",
        "Stock",
        "Material requirements",
        "Shortages",
        "Production priorities",
        "Purchase suggestions",
        "Production usage",
        "Wastage rates",
        "Material requisitions",
        "Production readiness",
        "Wastage report",
        "Notifications",
        "Audit Logs",
      ],
    ],
    ["warehouse", "Lan", ["Dashboard", "Stock", "Material requisitions", "Notifications"]],
    ["admin", "Ada Admin", ["Dashboard", "Notifications", "Audit Logs", "Data import"]],
  ];

  for (const [role, name, expected] of visibleNav) {
    it(`shows ${role} only the sidebar items the role can open`, async () => {
      signInAs(role, name);
      const { container } = renderAt("/");
      await screen.findByRole("heading", { name: "Dashboard" });
      const nav = screen.getByRole("navigation");
      expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(expected);
      expect(nav.querySelector(".locked-link-icon")).toBeNull();
      const aside = container.querySelector("aside.sidebar") as HTMLElement;
      expect(within(aside).getByRole("link", { name: "Settings" })).toBeInTheDocument();
    });
  }

  it("hides whole sections and groups with nothing to open", async () => {
    signInAs("warehouse", "Lan");
    renderAt("/");
    await screen.findByRole("heading", { name: "Dashboard" });
    const nav = screen.getByRole("navigation");
    expect(within(nav).queryByText("AI Document Checking")).toBeNull();
    expect(within(nav).getByText("Material Planning")).toBeInTheDocument();
    expect(within(nav).getByText("Stock & planning")).toBeInTheDocument();
    expect(within(nav).getByText("Usage & readiness")).toBeInTheDocument();
  });

  it("links Data import to /admin/import for admins", async () => {
    signInAs("admin", "Ada Admin");
    renderAt("/");
    await screen.findByRole("heading", { name: "Dashboard" });
    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: /Data import/ })).toHaveAttribute(
      "href",
      "/admin/import",
    );
    expect(within(nav).queryByText("Material Planning")).toBeNull();
  });

  it("opens the sidebar drawer from the menu button", async () => {
    window.innerWidth = 390;
    signInAs("planner");
    const { container } = renderAt("/");
    await screen.findByRole("heading", { name: "Dashboard" });
    const sidebar = container.querySelector("aside.sidebar")!;
    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(sidebar).not.toHaveClass("open");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(sidebar).toHaveClass("open");
    // Navigating closes the drawer.
    fireEvent.click(within(sidebar as HTMLElement).getByRole("link", { name: /Stock/ }));
    await screen.findByRole("heading", { name: "Stock" });
    expect(sidebar).not.toHaveClass("open");
  });

  it("shows the user menu with name, role and sign out", async () => {
    signInAs("planner");
    renderAt("/planning/stock");
    await screen.findByRole("heading", { name: "Stock" });
    const userButton = screen.getByRole("button", { name: /Minh/ });
    expect(userButton).toHaveTextContent("Production planner");
    fireEvent.click(userButton);
    fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    await screen.findByRole("heading", { name: "Sign in" });
    expect(h.auth.signOut).toHaveBeenCalled();
    // An explicit sign-out does not carry the previous user's page forward.
    await waitFor(() => expect(window.location.pathname + window.location.search).toBe("/login"));
  });

  it("opens Demo controls from the user menu in the Demo workspace", async () => {
    signInAs("planner");
    renderAt("/planning/stock");
    await screen.findByRole("heading", { name: "Stock" });
    fireEvent.click(screen.getByRole("button", { name: /Minh/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Demo controls" }));
    const title = await screen.findByRole("heading", { name: "Demo controls" });
    const modal = title.closest(".modal") as HTMLElement;
    expect(within(modal).getByRole("combobox")).toHaveValue("Baseline");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("has no Demo controls in the user menu for live-workspace users", async () => {
    signInAs("planner", "Minh", { workspace: "live" });
    renderAt("/planning/stock");
    await screen.findByRole("heading", { name: "Stock" });
    fireEvent.click(screen.getByRole("button", { name: /Minh/ }));
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Demo controls" })).toBeNull();
  });

  it("offers four text sizes and a language switch", async () => {
    signInAs("planner");
    renderAt("/");
    await screen.findByRole("heading", { name: "Dashboard" });
    fireEvent.click(screen.getByRole("button", { name: "Text size" }));
    const options = screen.getAllByRole("menuitemradio");
    expect(options.map((o) => o.textContent)).toEqual([
      "Small (90%)",
      "Default (100%)",
      "Large (115%)",
      "Extra large (130%)",
    ]);
    fireEvent.click(options[2]);
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue("--text-scale")).toBe("1.15"),
    );
    fireEvent.click(screen.getByRole("button", { name: /EN/ }));
    expect(await screen.findByRole("heading", { name: "Tổng quan" })).toBeInTheDocument();
  });

  it("hides the bell badge at zero unread", async () => {
    signInAs("planner");
    renderAt("/");
    await screen.findByRole("heading", { name: "Dashboard" });
    const bell = within(screen.getByRole("banner")).getByRole("link", { name: "Notifications" });
    expect(bell.querySelector("i")).toBeNull();
  });
});
