import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ update: vi.fn(async (_p: unknown): Promise<{ error?: Error }> => ({})) }));

vi.mock("../../prefs/PreferencesProvider", async (orig) => {
  const actual = await orig<typeof import("../../prefs/PreferencesProvider")>();
  return { ...actual, usePreferences: vi.fn() };
});

import { I18nProvider } from "../../i18n";
import { usePreferences } from "../../prefs/PreferencesProvider";
import { ToastProvider } from "../../ui";
import { SettingsPage } from "./SettingsPage";

const base = { lang: "en", theme: "light", textSize: "default", notifyActivity: true, notifyPlanning: true, weeklyEmail: false };

// Stateful stand-in for the provider: applies the patch like the real update does.
function Harness({ children }: { children: ReactNode }) {
  const [p, setP] = useState(base);
  vi.mocked(usePreferences).mockReturnValue({
    ...p,
    update: async (patch: Record<string, unknown>) => {
      const r = await h.update(patch);
      if (!r.error) setP((x) => ({ ...x, ...patch }));
      return r;
    },
  } as never);
  return (
    <I18nProvider lang={p.lang as "en" | "vi"}>
      <ToastProvider>{children}</ToastProvider>
    </I18nProvider>
  );
}
const mount = () => render(<Harness><SettingsPage /></Harness>);

beforeEach(() => {
  vi.clearAllMocks();
  h.update.mockImplementation(async () => ({}));
});

describe("SettingsPage", () => {
  it("choosing Tiếng Việt updates lang, the heading becomes Cài đặt and a toast shows", async () => {
    mount();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Settings");
    fireEvent.click(screen.getByRole("button", { name: /Tiếng Việt/ }));
    expect(h.update).toHaveBeenCalledWith({ lang: "vi" });
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Cài đặt"));
    expect(screen.getByRole("status")).toHaveTextContent("Đã lưu cài đặt");
  });

  it("shows 'Settings saved' on success", async () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: /Dark/ }));
    expect(h.update).toHaveBeenCalledWith({ theme: "dark" });
    expect(await screen.findByRole("status")).toHaveTextContent("Settings saved");
  });

  it("offers four text sizes with percentages and saves the choice", async () => {
    mount();
    for (const pct of ["90%", "100%", "115%", "130%"]) expect(screen.getByText(pct)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Extra large/ }));
    expect(h.update).toHaveBeenCalledWith({ textSize: "extra-large" });
  });

  it("saves the notification switches", async () => {
    mount();
    fireEvent.click(screen.getByRole("checkbox", { name: /Weekly email summary/ }));
    expect(h.update).toHaveBeenCalledWith({ weeklyEmail: true });
  });

  it("does not claim success when the save fails", async () => {
    h.update.mockImplementation(async () => ({ error: new Error("x") }));
    mount();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Dark/ }));
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
