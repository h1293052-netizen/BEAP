import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rpc: vi.fn(async () => ({ data: null, error: null })),
  logAction: vi.fn(async () => {}),
  notify: vi.fn(async () => {}),
}));

vi.mock("../../lib/supabase", () => ({ supabase: { rpc: h.rpc } }));
vi.mock("../audit/api", () => ({ logAction: h.logAction }));
vi.mock("../notifications/api", () => ({ notify: h.notify }));
vi.mock("../../auth/AuthProvider", () => ({
  useAuth: () => ({ profile: { id: "u1", role: "planner", workspace: "demo" } }),
}));
vi.mock("../../prefs/PreferencesProvider", () => ({
  usePreferences: () => ({ lang: "en", theme: "light", textSize: "default" }),
}));

import { ToastProvider } from "../../ui";
import { DemoStoreProvider, useDemo } from "./DemoStore";

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={["/"]}>
    <ToastProvider>
      <DemoStoreProvider>{children}</DemoStoreProvider>
    </ToastProvider>
  </MemoryRouter>
);

const renderDemo = () =>
  renderHook(() => ({ d: useDemo(), path: useLocation().pathname }), { wrapper });

beforeEach(() => vi.clearAllMocks());

describe("DemoStore for a demo planner", () => {
  it("plays Minh and starts with a gap of 98 panels", () => {
    const { result } = renderDemo();
    expect(result.current.d.role).toBe("Minh");
    expect(result.current.d.gap).toBe(98);
  });

  it("applying “Baseline • 20% approved” gives a gap of 120 without touching the shared workspace", () => {
    const { result } = renderDemo();
    act(() => result.current.d.applyScenario("Baseline • 20% approved"));
    expect(result.current.d.gap).toBe(120);
    expect(result.current.d.scenario).toBe("Baseline • 20% approved");
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it("resetDemo() restores the selected preset and resets the shared demo workspace once", () => {
    const { result } = renderDemo();
    act(() => result.current.d.applyScenario("Baseline • 20% approved"));
    act(() => result.current.d.setOnHand(50));
    act(() => result.current.d.resetDemo());
    expect(result.current.d.gap).toBe(120);
    expect(h.rpc).toHaveBeenCalledTimes(1);
    expect(h.rpc).toHaveBeenCalledWith("reset_demo_workspace");
  });

  it("routes navigate('crosscheck-detail') to the selected issue", () => {
    const { result } = renderDemo();
    act(() => {
      result.current.d.setIssueId("destination");
      result.current.d.navigate("crosscheck-detail");
    });
    expect(result.current.path).toBe("/crosscheck/destination");
    expect(result.current.d.issueId).toBe("destination");
  });

  it("log() writes one audit record and updates the local list", () => {
    const { result } = renderDemo();
    const before = result.current.d.audits.length;
    act(() =>
      result.current.d.log("Saved stock count", "MAT-OAK-PNL", "Material Planning", "stock", {
        effective: "95",
        reason: "Cycle count",
      }),
    );
    expect(h.logAction).toHaveBeenCalledTimes(1);
    expect(h.logAction).toHaveBeenCalledWith({
      feature: "Material Planning",
      object: "MAT-OAK-PNL",
      action: "Saved stock count",
      original: undefined,
      effective: "95",
      reason: "Cycle count",
      view: "stock",
    });
    expect(result.current.d.audits).toHaveLength(before + 1);
    expect(result.current.d.audits[0]).toMatchObject({ actor: "Minh", action: "Saved stock count" });
  });
});
