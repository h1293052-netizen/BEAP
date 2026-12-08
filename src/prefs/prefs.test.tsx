import "@testing-library/jest-dom/vitest";
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const eq = vi.fn(async () => ({ error: null }));
  const update = vi.fn(() => ({ eq }));
  return { eq, update, from: vi.fn(() => ({ update })), auth: { profile: null as unknown } };
});

vi.mock("../lib/supabase", () => ({ supabase: { from: h.from } }));
vi.mock("../auth/AuthProvider", () => ({
  useAuth: () => ({ profile: h.auth.profile, status: h.auth.profile ? "signedIn" : "signedOut" }),
}));

import { PreferencesProvider, usePreferences } from "./PreferencesProvider";

type Prefs = ReturnType<typeof usePreferences>;
let prefs: Prefs;
function Probe() {
  prefs = usePreferences();
  return null;
}
const mount = () =>
  render(
    <PreferencesProvider>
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
});
