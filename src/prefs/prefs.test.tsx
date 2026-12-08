import "@testing-library/jest-dom/vitest";
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const eq = vi.fn(async (): Promise<{ error: unknown }> => ({ error: null }));
  const update = vi.fn(() => ({ eq }));
  return { eq, update, from: vi.fn(() => ({ update })), auth: { profile: null as unknown, setProfile: vi.fn() } };
});

vi.mock("../lib/supabase", () => ({ supabase: { from: h.from } }));
vi.mock("../auth/AuthProvider", () => ({
  useAuth: () => ({ setProfile: h.auth.setProfile, profile: h.auth.profile, status: h.auth.profile ? "signedIn" : "signedOut" }),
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
    expect(h.auth.setProfile).toHaveBeenCalledWith(expect.objectContaining({ theme: "dark" }));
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
