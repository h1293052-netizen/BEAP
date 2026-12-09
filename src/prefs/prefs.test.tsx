import "@testing-library/jest-dom/vitest";
import { act, render, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const eq = vi.fn(async (): Promise<{ error: unknown }> => ({ error: null }));
  const update = vi.fn(() => ({ eq }));
  return { eq, update, from: vi.fn(() => ({ update })), auth: { profile: null as unknown, setProfile: vi.fn() as (...a: unknown[]) => unknown } };
});

vi.mock("../lib/supabase", () => ({ supabase: { from: h.from } }));
vi.mock("../auth/AuthProvider", () => ({
  useAuth: () => ({ setProfile: (p: unknown) => h.auth.setProfile(p), profile: h.auth.profile, status: h.auth.profile ? "signedIn" : "signedOut" }),
}));

import { PreferencesProvider, usePreferences } from "./PreferencesProvider";

type Prefs = ReturnType<typeof usePreferences>;
let prefs: Prefs;
function Probe() {
  prefs = usePreferences();
  return null;
}
const mount = (onError?: (e: Error) => void) =>
  render(
    <PreferencesProvider onError={onError}>
      <Probe />
    </PreferencesProvider>,
  );

const profile = {
  id: "u1",
  lang: "en",
  theme: "light",
  text_size: "default",
  notify_activity: true,
  notify_planning: true,
  weekly_email: false,
  disabled: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.style.removeProperty("--text-scale");
  h.auth.profile = null;
  h.auth.setProfile = vi.fn();
  h.eq.mockImplementation(async () => ({ error: null }));
});

describe("usePreferences", () => {
  it("applies --text-scale and saves to profiles when signed in", async () => {
    h.auth.profile = profile;
    mount();
    await act(async () => {
      await prefs.update({ textSize: "large" });
    });
    expect(document.documentElement.style.getPropertyValue("--text-scale")).toBe("1.15");
    expect(h.from).toHaveBeenCalledWith("profiles");
    expect(h.update).toHaveBeenCalledWith({ text_size: "large" });
    expect(h.eq).toHaveBeenCalledWith("id", "u1");
    expect(prefs.textSize).toBe("large");
  });

  it("toggles the dark class on <html>", async () => {
    h.auth.profile = { ...profile, theme: "dark" };
    mount();
    await waitFor(() => expect(document.documentElement).toHaveClass("dark"));
    await act(async () => {
      await prefs.update({ theme: "light" });
    });
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("uses localStorage while signed out", async () => {
    mount();
    await act(async () => {
      await prefs.update({ lang: "vi" });
    });
    expect(h.from).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("kodaflow.prefs")!)).toMatchObject({ lang: "vi" });
    expect(prefs.lang).toBe("vi");
  });

  it("reads the stored signed-out language on mount", () => {
    localStorage.setItem("kodaflow.prefs", JSON.stringify({ lang: "vi" }));
    mount();
    expect(prefs.lang).toBe("vi");
  });

  it("hands the saved values back to the auth profile", async () => {
    h.auth.profile = profile;
    mount();
    await act(async () => {
      await prefs.update({ theme: "dark" });
    });
    const arg = vi.mocked(h.auth.setProfile).mock.calls[0]![0];
    const next = typeof arg === "function" ? arg(profile) : arg;
    expect(next).toMatchObject({ theme: "dark", lang: "en" });
  });

  it("rolls back and reports instead of rejecting when saving fails", async () => {
    h.auth.profile = profile;
    h.eq.mockImplementation(async () => ({ error: { message: "rls" } }));
    const onError = vi.fn();
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    mount(onError);
    let result: Awaited<ReturnType<Prefs["update"]>> = {};
    await act(async () => {
      result = await prefs.update({ textSize: "large" });
    });
    await new Promise((r) => setTimeout(r, 0));
    process.off("unhandledRejection", unhandled);
    expect(result.error).toBeInstanceOf(Error);
    expect(onError).toHaveBeenCalled();
    expect(prefs.textSize).toBe("default");
    expect(document.documentElement.style.getPropertyValue("--text-scale")).toBe("1");
    expect(h.auth.setProfile).not.toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
  });
});

describe("overlapping saves", () => {
  type Row = Record<string, unknown>;
  let live: unknown;
  let release: Array<(r: { error: unknown }) => void>;
  let rows: Row[];

  function Host() {
    const [p, setP] = useState<unknown>(profile);
    live = p;
    h.auth.profile = p;
    h.auth.setProfile = (next: unknown) =>
      setP((cur: unknown) => (typeof next === "function" ? (next as (c: unknown) => unknown)(cur) : next));
    return (
      <PreferencesProvider>
        <Probe />
      </PreferencesProvider>
    );
  }

  beforeEach(() => {
    release = [];
    rows = [];
    h.update.mockImplementation(((row: Row) => {
      rows.push(row);
      return { eq: h.eq };
    }) as never);
    h.eq.mockImplementation(() => new Promise((res) => release.push(res as never)));
  });

  it("keeps both values when the first save resolves last", async () => {
    render(<Host />);
    let a!: Promise<unknown>, b!: Promise<unknown>;
    act(() => {
      a = prefs.update({ theme: "dark" });
      b = prefs.update({ lang: "vi" });
    });
    await act(async () => {
      release[1]!({ error: null });
      await b;
    });
    await act(async () => {
      release[0]!({ error: null });
      await a;
    });
    expect(prefs.theme).toBe("dark");
    expect(prefs.lang).toBe("vi");
    expect(live).toMatchObject({ theme: "dark", lang: "vi" });
  });

  it("does not flicker a pending change back while another save lands", async () => {
    render(<Host />);
    let a!: Promise<unknown>;
    act(() => {
      a = prefs.update({ theme: "dark" });
      void prefs.update({ lang: "vi" });
    });
    await act(async () => {
      release[0]!({ error: null });
      await a;
    });
    expect(prefs.lang).toBe("vi");
    expect(prefs.theme).toBe("dark");
  });

  it("a failed save reverts only its own field", async () => {
    const onError = vi.fn();
    function H2() {
      const [p, setP] = useState<unknown>(profile);
      live = p;
      h.auth.profile = p;
      h.auth.setProfile = (next: unknown) =>
        setP((cur: unknown) => (typeof next === "function" ? (next as (c: unknown) => unknown)(cur) : next));
      return (
        <PreferencesProvider onError={onError}>
          <Probe />
        </PreferencesProvider>
      );
    }
    render(<H2 />);
    let a!: Promise<{ error?: Error }>, b!: Promise<unknown>;
    act(() => {
      a = prefs.update({ theme: "dark" });
      b = prefs.update({ lang: "vi" });
    });
    await act(async () => {
      release[1]!({ error: null });
      await b;
    });
    let res!: { error?: Error };
    await act(async () => {
      release[0]!({ error: { message: "rls" } });
      res = await a;
    });
    expect(res.error).toBeInstanceOf(Error);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(prefs.theme).toBe("light");
    expect(prefs.lang).toBe("vi");
    expect(live).toMatchObject({ theme: "light", lang: "vi" });
  });
});
