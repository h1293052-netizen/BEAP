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
    readQueries: [] as unknown[][],
    listQueries: [] as Array<{ limit?: number; or?: string }>,
    failInsert: false,
    failRpc: false,
  };
  const desc = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    a.created_at === b.created_at ? (b.id as number) - (a.id as number) : a.created_at! < b.created_at! ? 1 : -1;
  const from = vi.fn((table: string) => {
    const chain: Record<string, unknown> = {};
    let op: "select" | "insert" = "select";
    let payload: unknown;
    let limit: number | undefined;
    let or: string | undefined;
    let ids: number[] | undefined;
    chain.select = () => chain;
    chain.order = () => chain;
    chain.eq = () => chain;
    chain.limit = (n: number) => ((limit = n), chain);
    chain.or = (f: string) => ((or = f), chain);
    chain.in = (_c: string, v: number[]) => ((ids = v), chain);
    chain.insert = (p: unknown) => {
      op = "insert";
      payload = p;
      return chain;
    };
    chain.maybeSingle = async () => ({ data: { workspace: "demo" }, error: null });
    chain.then = (res: (v: unknown) => void) => {
      if (op === "insert") {
        if (state.failInsert) return res({ error: { code: "XX000", message: "boom" } });
        if (table === "notification_reads") {
          for (const r of [payload].flat() as Array<{ notification_id: number }>) state.reads.add(r.notification_id);
        } else state.inserted.push(payload);
        return res({ error: null });
      }
      if (table === "notifications") {
        state.listQueries.push({ limit, or });
        let rows = [...state.notices].sort(desc);
        const m = or && /created_at\.lt\."([^"]+)",and\(created_at\.eq\."[^"]+",id\.lt\.(\d+)\)/.exec(or);
        if (m) rows = rows.filter((r) => desc(r, { created_at: m[1], id: Number(m[2]) }) > 0);
        return res({ data: rows.slice(0, limit ?? rows.length), error: null });
      }
      state.readQueries.push(ids ?? []);
      const visible = [...state.reads].filter((id) => !ids || ids.includes(id));
      return res({ data: visible.map((notification_id) => ({ notification_id })), error: null });
    };
    return chain;
  });
  const rpc = vi.fn(async (fn: string) => {
    if (state.failRpc) return { data: null, error: { code: "XX000", message: "boom" } };
    if (fn === "unread_notification_count")
      return { data: state.notices.filter((n) => !state.reads.has(n.id as number)).length, error: null };
    if (fn === "mark_all_notifications_read") {
      for (const n of state.notices) state.reads.add(n.id as number);
      return { data: 0, error: null };
    }
    return { data: null, error: { message: `unexpected rpc ${fn}` } };
  });
  const channel = vi.fn(() => {
    const ch = { on: vi.fn((_t: string, _f: unknown, cb: () => void) => { state.handlers.push(cb); return ch; }), subscribe: vi.fn(() => ch) };
    return ch;
  });
  const removeChannel = vi.fn(() => { state.removed++; });
  const auth = { getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1" } } } })) };
  return { state, from, rpc, channel, removeChannel, auth };
});

vi.mock("../../lib/supabase", () => ({ supabase: { from: h.from, rpc: h.rpc, channel: h.channel, removeChannel: h.removeChannel, auth: h.auth } }));
vi.mock("../../auth/AuthProvider", () => ({ useAuth: () => ({ profile: { id: "u1", workspace: "demo", role: "planner" } }) }));

import { I18nProvider } from "../../i18n";
import { ToastProvider } from "../../ui";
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
    <I18nProvider lang="en">
      <ToastProvider>
        <MemoryRouter>{children}</MemoryRouter>
      </ToastProvider>
    </I18nProvider>
  </QueryClientProvider>
);
const many = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1, source: "Material Planning", object: `MR-${i + 1}`, issue: `Notice ${i + 1}`, view: "stock",
    created_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(),
  }));

beforeEach(() => {
  vi.clearAllMocks();
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.state.notices = seed();
  h.state.reads = new Set([4]);
  h.state.handlers = [];
  h.state.inserted = [];
  h.state.removed = 0;
  h.state.readQueries = [];
  h.state.listQueries = [];
  h.state.failInsert = false;
  h.state.failRpc = false;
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

describe("server-side count and paging", () => {
  it("counts unread on the server, not from the loaded list", async () => {
    h.state.notices = many(1200);
    h.state.reads = new Set();
    const { result } = renderHook(() => useUnreadCount(), { wrapper });
    await waitFor(() => expect(result.current).toBe(1200));
    expect(h.rpc).toHaveBeenCalledWith("unread_notification_count");
    expect(h.state.listQueries).toHaveLength(0);
  });

  it("marks all read through the server procedure, including notices not loaded", async () => {
    h.state.notices = many(120);
    const { result } = renderHook(() => ({ count: useUnreadCount(), n: useNotifications() }), { wrapper });
    await waitFor(() => expect(result.current.n.notifications).toHaveLength(50));
    await act(async () => {
      await result.current.n.markAllRead();
    });
    expect(h.rpc).toHaveBeenCalledWith("mark_all_notifications_read");
    await waitFor(() => expect(result.current.count).toBe(0));
  });

  it("loads the newest 50, reads only for those ids, and Load more fetches the next page", async () => {
    h.state.notices = many(55);
    h.state.reads = new Set([55, 3]);
    render(<NotificationsPage />, { wrapper });
    await screen.findByText("Notice 55");
    expect(screen.getAllByRole("button", { name: /Notice \d+/ })).toHaveLength(50);
    expect(screen.queryByText("Notice 5")).not.toBeInTheDocument();
    expect(h.state.listQueries[0]).toEqual({ limit: 51, or: undefined });
    expect(h.state.readQueries[0]).toHaveLength(50);
    expect(h.state.readQueries[0]).toContain(55);
    expect(h.state.readQueries[0]).not.toContain(3);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await screen.findByText("Notice 1");
    expect(screen.getAllByRole("button", { name: /Notice \d+/ })).toHaveLength(55);
    expect(h.state.listQueries.at(-1)!.or).toContain("id.lt.6");
    expect(screen.getByText("Notice 3").closest("button")).not.toHaveClass("unread");
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });
});

describe("mutation failures", () => {
  it("shows a toast when marking one notification read fails", async () => {
    h.state.failInsert = true;
    render(<NotificationsPage />, { wrapper });
    fireEvent.click((await screen.findByText("98 panel shortage")).closest("button")!);
    expect(await screen.findByRole("status")).toHaveTextContent("Could not update your notifications. Try again.");
  });

  it("shows a toast when Mark all read fails", async () => {
    render(<NotificationsPage />, { wrapper });
    await screen.findByText("98 panel shortage");
    h.state.failRpc = true;
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Could not update your notifications. Try again.");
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
        <ToastProvider>
          <MemoryRouter initialEntries={["/notifications"]}>
            <Routes>
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/planning/requirements/:orderRef" element={<p>requirement page</p>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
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
