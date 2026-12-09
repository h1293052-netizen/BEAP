import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state = {
    notices: [] as Record<string, unknown>[],
    reads: new Set<number>(),
    handlers: [] as Array<() => void>,
    inserted: [] as unknown[],
    removed: 0,
  };
  const from = vi.fn((table: string) => {
    const chain: Record<string, unknown> = {};
    let op: "select" | "insert" = "select";
    let payload: unknown;
    chain.select = () => chain;
    chain.order = () => chain;
    chain.eq = () => chain;
    chain.insert = (p: unknown) => {
      op = "insert";
      payload = p;
      return chain;
    };
    chain.maybeSingle = async () => ({ data: { workspace: "demo" }, error: null });
    chain.then = (res: (v: unknown) => void) => {
      if (op === "insert") {
        if (table === "notification_reads")
          for (const r of payload as Array<{ notification_id: number }>) state.reads.add(r.notification_id);
        else state.inserted.push(payload);
        return res({ error: null });
      }
      if (table === "notifications") return res({ data: state.notices, error: null });
      return res({ data: [...state.reads].map((notification_id) => ({ notification_id })), error: null });
    };
    return chain;
  });
  const channel = vi.fn(() => {
    const ch = { on: vi.fn((_t: string, _f: unknown, cb: () => void) => { state.handlers.push(cb); return ch; }), subscribe: vi.fn(() => ch) };
    return ch;
  });
  const removeChannel = vi.fn(() => { state.removed++; });
  const auth = { getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1" } } } })) };
  return { state, from, channel, removeChannel, auth };
});

vi.mock("../../lib/supabase", () => ({ supabase: { from: h.from, channel: h.channel, removeChannel: h.removeChannel, auth: h.auth } }));
vi.mock("../../auth/AuthProvider", () => ({ useAuth: () => ({ profile: { id: "u1", workspace: "demo", role: "planner" } }) }));

import { notify, useNotifications } from "./api";
import { NotificationsPage } from "./NotificationsPage";
import { useUnreadCount } from "./useUnreadCount";

const seed = () => [
  { id: 1, source: "AI Document Checking", object: "CI-1024", issue: "Invoice date needs verification", view: "extraction", created_at: "2026-11-18T01:12:00Z" },
  { id: 3, source: "Material Planning", object: "SO-26041", issue: "98 panel shortage", view: "requirement-detail", created_at: "2026-11-18T00:50:00Z" },
  { id: 4, source: "Material Planning", object: "MR-26010", issue: "Draft requisition ready", view: "requisition-detail", created_at: "2026-11-18T00:30:00Z" },
];

let qc: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.state.notices = seed();
  h.state.reads = new Set([4]);
  h.state.handlers = [];
  h.state.inserted = [];
  h.state.removed = 0;
});

describe("useUnreadCount / markRead", () => {
  it("drops from 2 to 1 after markRead", async () => {
    const { result } = renderHook(() => ({ count: useUnreadCount(), n: useNotifications() }), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(2));
    await act(async () => {
      await result.current.n.markRead(1);
    });
    await waitFor(() => expect(result.current.count).toBe(1));
  });

  it("markAllRead clears the count", async () => {
    const { result } = renderHook(() => ({ count: useUnreadCount(), n: useNotifications() }), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(2));
    await act(async () => {
      await result.current.n.markAllRead();
    });
    await waitFor(() => expect(result.current.count).toBe(0));
  });

  it("refreshes on a realtime event and removes its channels on unmount", async () => {
    const { result, unmount } = renderHook(() => useUnreadCount(), { wrapper });
    await waitFor(() => expect(result.current).toBe(2));
    h.state.notices = [{ id: 5, source: "Material Planning", object: "X", issue: "new", view: "stock", created_at: "2026-11-19T00:00:00Z" }, ...seed()];
    act(() => h.state.handlers.forEach((cb) => cb()));
    await waitFor(() => expect(result.current).toBe(3));
    unmount();
    expect(h.state.removed).toBe(1);
  });
});

describe("notify", () => {
  it("inserts without selecting, for the caller's workspace", async () => {
    await notify({ source: "S", object: "O", issue: "I", view: "stock", recipientRole: "warehouse" });
    expect(h.state.inserted).toEqual([{ workspace: "demo", recipient_role: "warehouse", source: "S", object: "O", issue: "I", view: "stock" }]);
  });
});

describe("NotificationsPage", () => {
  it("marks a row read and navigates on click", async () => {
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/notifications"]}>
          <Routes>
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/planning/requirements/:orderRef" element={<p>requirement page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const row = (await screen.findByText("98 panel shortage")).closest("button")!;
    expect(row).toHaveClass("unread");
    fireEvent.click(row);
    await screen.findByText("requirement page");
    expect(h.state.reads.has(3)).toBe(true);
  });

  it("Mark all read removes unread styling", async () => {
    render(<NotificationsPage />, { wrapper });
    await screen.findByText("98 panel shortage");
    expect(document.querySelectorAll(".notice.unread")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    await waitFor(() => expect(document.querySelectorAll(".notice.unread")).toHaveLength(0));
  });
});
