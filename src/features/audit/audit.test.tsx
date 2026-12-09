import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const rows = [
    { id: 1, object: "SO-1024", feature: "AI Document Checking", action: "Documents added", actor_name: "Grace", actor_role: "shipping_staff", original: null, effective: "4 docs", reason: null, view: "documents", created_at: "2026-11-18T01:10:00Z" },
    { id: 2, object: "SO-26041", feature: "Material Planning", action: "Requirement reviewed", actor_name: "Minh", actor_role: "planner", original: null, effective: null, reason: "v1", view: "requirement-detail", created_at: "2026-11-18T00:50:00Z" },
    { id: 3, object: "SO-1024", feature: "AI Document Checking", action: "Approved", actor_name: "Mr Lim", actor_role: "shipping_head", original: "Draft", effective: "Approved", reason: null, view: "approval-detail", created_at: "2026-11-18T03:00:00Z" },
  ];
  const calls = { eq: [] as unknown[][], orders: [] as unknown[][] };
  const from = vi.fn(() => {
    let data = [...rows];
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = (c: string, v: string) => {
      calls.eq.push([c, v]);
      data = data.filter((r) => (r as Record<string, unknown>)[c] === v);
      return chain;
    };
    chain.order = (c: string, o: { ascending: boolean }) => {
      calls.orders.push([c, o.ascending]);
      if (c === "created_at") data.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      return chain;
    };
    chain.then = (res: (v: unknown) => void) => res({ data, error: null });
    return chain;
  });
  const rpc = vi.fn(async () => ({ data: 1, error: null }));
  return { from, rpc, calls };
});

vi.mock("../../lib/supabase", () => ({ supabase: { from: h.from, rpc: h.rpc } }));
vi.mock("../../auth/AuthProvider", () => ({ useAuth: () => ({ profile: { id: "u1", workspace: "demo", role: "planning_supervisor" } }) }));

import { logAction } from "./api";
import { AuditPage } from "./AuditPage";

const mount = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <AuditPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.calls.eq.length = 0;
});

describe("AuditPage", () => {
  it("lists rows newest first", async () => {
    mount("/audit");
    await screen.findByText("Mr Lim");
    const objects = screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[3].textContent);
    expect(objects).toEqual(["SO-1024", "SO-1024", "SO-26041"]);
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Mr Lim");
  });

  it("filters by ?object= and hides other objects", async () => {
    mount("/audit?object=SO-1024");
    await screen.findByText("Mr Lim");
    expect(h.calls.eq).toContainEqual(["object", "SO-1024"]);
    expect(screen.queryByText("SO-26041")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter SO-1024" })).toBeInTheDocument();
  });

  it("links each row to its view", async () => {
    mount("/audit");
    const links = await screen.findAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toContain("/planning/requirements/SO-26041");
  });
});

describe("logAction", () => {
  it("calls public.log_action without the omitted optional fields (stored as null)", async () => {
    await logAction({ feature: "F", object: "O", action: "A", view: "audit" });
    expect(h.rpc).toHaveBeenCalledWith("log_action", { feature: "F", object: "O", action: "A", view: "audit" });
    const args = (h.rpc.mock.calls[0] as unknown[])[1] as Record<string, unknown>;
    // undefined is dropped from the JSON body, so the server default (null) applies.
    expect([args.original, args.effective, args.reason]).toEqual([undefined, undefined, undefined]);
    expect(JSON.parse(JSON.stringify(args))).toEqual({ feature: "F", object: "O", action: "A", view: "audit" });
  });
  it("throws when the procedure fails", async () => {
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: "no" } } as never);
    await expect(logAction({ feature: "F", object: "O", action: "A", view: "audit" })).rejects.toBeTruthy();
  });
});
