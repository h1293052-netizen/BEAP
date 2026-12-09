import "@testing-library/jest-dom/vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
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

import { I18nProvider } from "../../i18n";
import { ToastProvider } from "../../ui";
import { DemoStoreProvider, useDemo } from "./DemoStore";
import { ResetConfirm } from "./DemoControls";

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

describe("DemoStore failures show a translated toast", () => {
  const renderIn = (lang: "en" | "vi") =>
    renderHook(() => useDemo(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider lang={lang}>
          <MemoryRouter initialEntries={["/"]}>
            <ToastProvider>
              <DemoStoreProvider>{children}</DemoStoreProvider>
            </ToastProvider>
          </MemoryRouter>
        </I18nProvider>
      ),
    });
  const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

  it("when the shared reset request is rejected (network)", async () => {
    h.rpc.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { result } = renderIn("en");
    act(() => result.current.resetDemo());
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("Could not reset the shared demo history.");
  });

  it("when the shared reset returns an error, in Vietnamese", async () => {
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: "no" } } as never);
    const { result } = renderIn("vi");
    act(() => result.current.resetDemo());
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("Không thể đặt lại lịch sử demo dùng chung.");
  });

  it("when an audit record cannot be saved, in Vietnamese", async () => {
    h.logAction.mockRejectedValueOnce(new Error("no"));
    const { result } = renderIn("vi");
    act(() => result.current.log("Saved stock count", "MAT-OAK-PNL", "Material Planning", "stock"));
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("Không thể lưu vào nhật ký kiểm tra.");
  });

  it("when a notification cannot be sent, in Vietnamese", async () => {
    h.notify.mockRejectedValueOnce(new Error("no"));
    const { result } = renderIn("vi");
    act(() => result.current.notify("Issue", "SO-1", "Material Planning", "stock"));
    await settle();
    expect(screen.getByRole("status")).toHaveTextContent("Không thể gửi thông báo.");
  });
});

describe("Reset sample data confirmation", () => {
  it.each([
    ["en", "It also resets the shared demo history (audit log and notifications) for all demo accounts"],
    ["vi", "Thao tác cũng đặt lại lịch sử demo dùng chung (nhật ký kiểm tra và thông báo) cho tất cả tài khoản demo"],
  ] as const)("warns in %s that the shared demo history is reset for everyone", (lang, text) => {
    render(
      <I18nProvider lang={lang}>
        <MemoryRouter>
          <ToastProvider>
            <DemoStoreProvider>
              <ResetConfirm />
            </DemoStoreProvider>
          </ToastProvider>
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(screen.getByText(text, { exact: false })).toBeInTheDocument();
  });
});
