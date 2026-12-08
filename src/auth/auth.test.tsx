import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state = {
    session: null as null | { user: { id: string; email: string } },
    profile: null as null | Record<string, unknown>,
    signInError: null as null | { message: string },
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
    signInWithPassword: vi.fn(async () => {
      if (state.signInError) return { data: { session: null }, error: state.signInError };
      state.session = { user: { id: "u1", email: "grace@kodaflow.demo" } };
      return { data: { session: state.session }, error: null };
    }),
    signOut: vi.fn(async () => {
      state.session = null;
      return { error: null };
    }),
  };
  const rpc = vi.fn(async () => ({ data: 1, error: null }));
  const from = vi.fn(() => {
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = () => chain;
    chain.maybeSingle = async () => {
      if (state.gate) await state.gate;
      if (state.profileError) return { data: null, error: { message: "network" } };
      return { data: state.profile, error: null };
    };
    chain.update = () => chain;
    return chain;
  });
  return { state, auth, rpc, from };
});

vi.mock("../lib/supabase", () => ({
  supabase: { auth: h.auth, rpc: h.rpc, from: h.from },
}));

import { PreferencesProvider } from "../prefs/PreferencesProvider";
import { AccountDisabled, AuthError, AuthProvider, useAuth } from "./AuthProvider";
import { LoginPage } from "./LoginPage";

const baseProfile = {
  id: "u1",
  workspace: "live",
  display_name: "Grace",
  role: "shipping_staff",
  lang: "en",
  theme: "light",
  text_size: "default",
  notify_activity: true,
  notify_planning: true,
  weekly_email: false,
  disabled: false,
  created_at: "2026-01-01T00:00:00Z",
};

function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname + loc.search}</div>;
}

function Status() {
  const { status } = useAuth();
  return <div data-testid="status">{status}</div>;
}

function renderLogin(entry = "/login?next=%2Fplanning%2Fstock") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <PreferencesProvider>
          <Status />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </PreferencesProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

const fill = (email: string, password: string) => {
  fireEvent.change(screen.getByLabelText("Work email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

beforeEach(() => {
  h.state.session = null;
  h.state.profile = { ...baseProfile };
  h.state.signInError = null;
  h.state.listener = null;
  h.state.profileError = false;
  h.state.gate = null;
  localStorage.clear();
  vi.clearAllMocks();
});

describe("LoginPage validation", () => {
  it("asks for an email when empty", async () => {
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter your work email.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
  });

  it("rejects a malformed email", async () => {
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fill("not-an-email", "x");
    expect(await screen.findByText("Enter a valid email.")).toBeInTheDocument();
    expect(h.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("shows the invalid-credentials message", async () => {
    h.state.signInError = { message: "Invalid login credentials" };
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fill("grace@kodaflow.demo", "wrong");
    expect(await screen.findByText("Email or password is incorrect.")).toBeInTheDocument();
  });
});

describe("sign-in flow", () => {
  it("navigates to ?next= after a successful sign-in and audits it", async () => {
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fill("grace@kodaflow.demo", "demo1234");
    await waitFor(() =>
      expect(screen.getByTestId("where")).toHaveTextContent("/planning/stock"),
    );
    expect(h.rpc).toHaveBeenCalledWith(
      "log_action",
      expect.objectContaining({
        feature: "Account",
        object: "grace@kodaflow.demo",
        action: "Signed in",
        view: "dashboard",
      }),
    );
  });

  it("defaults to / when next is absent or unsafe", async () => {
    renderLogin("/login?next=%2F%2Fevil.com");
    await screen.findByRole("heading", { name: "Sign in" });
    fill("grace@kodaflow.demo", "demo1234");
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(/^\/$/));
  });

  it("refuses a disabled profile and signs it out again", async () => {
    h.state.profile = { ...baseProfile, disabled: true };
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fill("grace@kodaflow.demo", "demo1234");
    expect(
      await screen.findByText("Your account is disabled. Contact your administrator."),
    ).toBeInTheDocument();
    expect(h.auth.signOut).toHaveBeenCalled();
    expect(screen.getByTestId("status")).toHaveTextContent("signedOut");
  });
});

describe("AuthProvider", () => {
  it("reports status disabled when the loaded profile is disabled", async () => {
    h.state.session = { user: { id: "u1", email: "grace@kodaflow.demo" } };
    h.state.profile = { ...baseProfile, disabled: true };
    render(
      <AuthProvider>
        <Status />
        <AccountDisabled />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("disabled"));
    expect(
      screen.getByText("Your account is disabled. Contact your administrator."),
    ).toBeInTheDocument();
  });

  it("is signedIn with a profile for an active session, and signedOut after SIGNED_OUT", async () => {
    h.state.session = { user: { id: "u1", email: "grace@kodaflow.demo" } };
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedIn"));
    await act(async () => {
      h.state.listener?.("SIGNED_OUT", null);
    });
    expect(screen.getByTestId("status")).toHaveTextContent("signedOut");
  });

  it("ignores a late profile fetch that resolves after SIGNED_OUT", async () => {
    let release!: () => void;
    h.state.gate = new Promise<void>((r) => (release = r));
    h.state.session = { user: { id: "u1", email: "grace@kodaflow.demo" } };
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
    await waitFor(() => expect(h.auth.getSession).toHaveBeenCalled());
    await act(async () => {
      h.state.listener?.("SIGNED_OUT", null);
    });
    expect(screen.getByTestId("status")).toHaveTextContent("signedOut");
    await act(async () => {
      release();
      await Promise.resolve();
    });
    expect(screen.getByTestId("status")).toHaveTextContent("signedOut");
  });

  it("exposes status error (not signedOut) when the profile query fails, and retries", async () => {
    h.state.session = { user: { id: "u1", email: "grace@kodaflow.demo" } };
    h.state.profileError = true;
    render(
      <AuthProvider>
        <Status />
        <AuthError />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("error"));
    expect(screen.getByText("Could not load your account")).toBeInTheDocument();
    h.state.profileError = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedIn"));
  });
});
