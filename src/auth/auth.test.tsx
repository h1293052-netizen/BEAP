import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state = {
    session: null as null | { user: { id: string; email: string } },
    profile: null as null | Record<string, unknown>,
    signInError: null as null | { message: string; status?: number; code?: string; name?: string },
    signInThrows: false,
    listener: null as null | ((event: string, session: unknown) => void),
    profileError: false,
    gate: null as null | Promise<void>,
    saveGate: null as null | Promise<void>,
  };
  const auth = {
    getSession: vi.fn(async () => ({ data: { session: state.session } })),
    onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
      state.listener = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
    signInWithPassword: vi.fn(async () => {
      if (state.signInThrows) throw new TypeError("Failed to fetch");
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
      return { data: state.profile ? { ...state.profile } : state.profile, error: null };
    };
    chain.update = () => ({
      eq: async () => {
        if (state.saveGate) await state.saveGate;
        return { error: null };
      },
    });
    return chain;
  });
  return { state, auth, rpc, from };
});

vi.mock("../lib/supabase", () => ({
  supabase: { auth: h.auth, rpc: h.rpc, from: h.from },
}));

import { PreferencesProvider, usePreferences } from "../prefs/PreferencesProvider";
import { reportIfAccessDenied } from "./accessDenied";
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
  h.state.signInThrows = false;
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
    h.state.signInError = { message: "Invalid login credentials", status: 400, code: "invalid_credentials" };
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fill("grace@kodaflow.demo", "wrong");
    expect(await screen.findByText("Email or password is incorrect.")).toBeInTheDocument();
  });

  it.each([
    ["a network failure", { message: "Failed to fetch", status: 0, name: "AuthRetryableFetchError" }],
    ["a server error", { message: "Internal Server Error", status: 500, code: "unexpected_failure" }],
    ["rate limiting", { message: "Too many requests", status: 429, code: "over_request_rate_limit" }],
  ])("does not blame the password for %s", async (_label, err) => {
    h.state.signInError = err;
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fill("grace@kodaflow.demo", "demo1234");
    expect(await screen.findByText("Could not sign in right now. Try again.")).toBeInTheDocument();
    expect(screen.queryByText("Email or password is incorrect.")).not.toBeInTheDocument();
  });

  it("shows the unavailable message when the sign-in request throws", async () => {
    h.state.signInThrows = true;
    renderLogin();
    await screen.findByRole("heading", { name: "Sign in" });
    fill("grace@kodaflow.demo", "demo1234");
    expect(await screen.findByText("Could not sign in right now. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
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

describe("AuthProvider: account disabled during a session", () => {
  const profileCalls = () => h.from.mock.calls.filter((c) => (c as unknown[])[0] === "profiles").length;
  const mountSignedIn = async () => {
    h.state.session = { user: { id: "u1", email: "grace@kodaflow.demo" } };
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedIn"));
  };
  const becomeVisible = () =>
    act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((r) => setTimeout(r, 0));
    });
  let now = 1_000_000;
  let clock: { mockRestore(): void };
  beforeEach(() => {
    now += 10 * 60_000;
    clock = vi.spyOn(Date, "now").mockImplementation(() => now);
  });
  afterEach(() => clock.mockRestore());

  it("re-checks the profile on TOKEN_REFRESHED and shows disabled", async () => {
    await mountSignedIn();
    h.state.profile = { ...baseProfile, disabled: true };
    await act(async () => {
      h.state.listener?.("TOKEN_REFRESHED", h.state.session);
      await new Promise((r) => setTimeout(r, 0));
    });
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("disabled"));
  });

  it("re-checks when the tab becomes visible, at most once per 60 seconds", async () => {
    await mountSignedIn();
    const before = profileCalls();
    await becomeVisible();
    expect(profileCalls()).toBe(before + 1);
    now += 30_000;
    await becomeVisible();
    expect(profileCalls()).toBe(before + 1);
    now += 31_000;
    h.state.profile = { ...baseProfile, disabled: true };
    await becomeVisible();
    expect(profileCalls()).toBe(before + 2);
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("disabled"));
  });

  it("re-checks when feature code reports an access-denied error; a missing profile shows disabled", async () => {
    await mountSignedIn();
    const before = profileCalls();
    reportIfAccessDenied({ code: "PGRST116", message: "not found" });
    expect(profileCalls()).toBe(before);
    h.state.profile = null;
    await act(async () => {
      reportIfAccessDenied({ code: "42501", message: "not allowed: no active profile" });
      await new Promise((r) => setTimeout(r, 0));
    });
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("disabled"));
  });

  it("stays signed in when the re-check itself fails or the profile is still active", async () => {
    await mountSignedIn();
    h.state.profileError = true;
    await act(async () => {
      reportIfAccessDenied({ message: "not allowed: no active profile" });
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.getByTestId("status")).toHaveTextContent("signedIn");
    h.state.profileError = false;
    await becomeVisible();
    expect(screen.getByTestId("status")).toHaveTextContent("signedIn");
  });
});

describe("AuthProvider: re-checks never undo a preference save", () => {
  let api: ReturnType<typeof usePreferences>;
  function Probe() {
    api = usePreferences();
    return <Status />;
  }
  const mount = async () => {
    h.state.session = { user: { id: "u1", email: "grace@kodaflow.demo" } };
    h.state.profile = { ...baseProfile };
    render(
      <AuthProvider>
        <PreferencesProvider>
          <Probe />
        </PreferencesProvider>
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signedIn"));
  };
  const recheckNow = () =>
    act(async () => {
      reportIfAccessDenied({ code: "42501", message: "not allowed: no active profile" });
      await new Promise((r) => setTimeout(r, 0));
    });

  it("an unchanged profile does not reset prefs while a save is in flight", async () => {
    await mount();
    let release!: () => void;
    h.state.saveGate = new Promise<void>((r) => (release = r));
    let saving!: Promise<unknown>;
    act(() => {
      saving = api.update({ lang: "vi" });
    });
    expect(api.lang).toBe("vi");
    await recheckNow();
    expect(api.lang).toBe("vi");
    await act(async () => {
      release();
      await saving;
    });
    expect(api.lang).toBe("vi");
  });

  it("a re-check read that started before a save and lands after it does not bring back old prefs", async () => {
    await mount();
    let land!: () => void;
    h.state.gate = new Promise<void>((r) => (land = r));
    await recheckNow();
    await act(async () => {
      await api.update({ lang: "vi" });
    });
    expect(api.lang).toBe("vi");
    await act(async () => {
      land();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(api.lang).toBe("vi");
  });

  it("a load that started before a save and lands after it does not bring back old prefs", async () => {
    await mount();
    let land!: () => void;
    h.state.gate = new Promise<void>((r) => (land = r));
    await act(async () => {
      h.state.listener?.("SIGNED_IN", h.state.session);
      await new Promise((r) => setTimeout(r, 5));
    });
    await act(async () => {
      await api.update({ lang: "vi" });
    });
    expect(api.lang).toBe("vi");
    await act(async () => {
      land();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(api.lang).toBe("vi");
  });

  it("a disabled profile still locks when it lands after a save", async () => {
    await mount();
    let land!: () => void;
    h.state.gate = new Promise<void>((r) => (land = r));
    h.state.profile = { ...baseProfile, disabled: true };
    await recheckNow();
    await act(async () => {
      await api.update({ lang: "vi" });
    });
    await act(async () => {
      land();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.getByTestId("status")).toHaveTextContent("disabled");
  });
});
