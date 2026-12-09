import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const rows = [
    { id: 1, object: "SO-1024", feature: "AI Document Checking", action: "Documents added", actor_name: "Grace", actor_role: "shipping_staff", original: null, effective: "4 docs", reason: null, view: "documents", created_at: "2026-11-18T01:10:00Z" },
    { id: 2, object: "SO-26041", feature: "Material Planning", action: "Requirement reviewed", actor_name: "Minh", actor_role: "planner", original: null, effective: null, reason: "v1", view: "requirement-detail", created_at: "2026-11-18T00:50:00Z" },
    { id: 3, object: "SO-1024", feature: "AI Document Checking", action: "Approved", actor_name: "Mr Lim", actor_role: "shipping_head", original: "Draft", effective: "Approved", reason: null, view: "approval-detail", created_at: "2026-11-18T03:00:00Z" },
  ];
  const calls = { eq: [] as unknown[][], orders: [] as unknown[][], or: [] as string[], limit: [] as number[] };
  const state = { extra: [] as Array<Record<string, unknown>> };
  const from = vi.fn(() => {
    let data: Array<Record<string, unknown>> = [...rows, ...state.extra];
    let limit: number | undefined;
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.eq = (c: string, v: string) => {
      calls.eq.push([c, v]);
      data = data.filter((r) => r[c] === v);
      return chain;
    };
    chain.or = (f: string) => {
      calls.or.push(f);
      const search = /^actor_name\.ilike\."\*(.*)\*",object\.ilike/.exec(f);
      if (search) {
        const term = search[1].toLowerCase();
        data = data.filter((r) => ["actor_name", "object", "action"].some((c) => String(r[c] ?? "").toLowerCase().includes(term)));
      }
      const cursor = /^created_at\.lt\."([^"]+)",and\(created_at\.eq\."[^"]+",id\.lt\.(\d+)\)$/.exec(f);
      if (cursor)
        data = data.filter((r) => (r.created_at as string) < cursor[1] || (r.created_at === cursor[1] && (r.id as number) < Number(cursor[2])));
      return chain;
    };
    chain.order = (c: string, o: { ascending: boolean }) => {
      calls.orders.push([c, o.ascending]);
      if (c === "created_at")
        data.sort((a, b) => (a.created_at === b.created_at ? (b.id as number) - (a.id as number) : (a.created_at as string) < (b.created_at as string) ? 1 : -1));
      return chain;
    };
    chain.limit = (n: number) => {
      calls.limit.push(n);
      limit = n;
      return chain;
    };
    chain.then = (res: (v: unknown) => void) => res({ data: data.slice(0, limit ?? data.length), error: null });
    return chain;
  });
  const rpc = vi.fn(async () => ({ data: 1, error: null }));
  return { from, rpc, calls, state };
});

vi.mock("../../lib/supabase", () => ({ supabase: { from: h.from, rpc: h.rpc } }));
vi.mock("../../auth/AuthProvider", () => ({ useAuth: () => ({ profile: { id: "u1", workspace: "demo", role: "planning_supervisor" } }) }));

import { I18nProvider } from "../../i18n";
import { onAccessDenied } from "../../auth/accessDenied";
import { auditSearchFilter, logAction } from "./api";
import { AuditPage } from "./AuditPage";

const mount = (url: string, lang: "en" | "vi" = "en") =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider lang={lang}>
        <MemoryRouter initialEntries={[url]}>
          <AuditPage />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  );
const objects = () => screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[3].textContent);

beforeEach(() => {
  vi.clearAllMocks();
  h.calls.eq.length = 0;
  h.calls.or.length = 0;
  h.calls.limit.length = 0;
  h.state.extra = [];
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

describe("AuditPage filters (server side)", () => {
  it("shows the prototype search box and feature filter", async () => {
    mount("/audit");
    await screen.findByText("Mr Lim");
    expect(screen.getByPlaceholderText("Search actor, object or action...")).toBeInTheDocument();
    const select = screen.getByRole("combobox", { name: "Filter" });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "All features", "AI Document Checking", "Material Planning",
    ]);
    expect(select).toHaveValue("All features");
    expect(h.calls.limit).toEqual([51]);
  });

  it("searches actor, object and action on the server", async () => {
    mount("/audit");
    await screen.findByText("Mr Lim");
    fireEvent.change(screen.getByPlaceholderText("Search actor, object or action..."), { target: { value: "minh" } });
    await waitFor(() => expect(objects()).toEqual(["SO-26041"]));
    expect(h.calls.or).toContain(auditSearchFilter("minh"));
  });

  it("filters by feature on the server and keeps the ?object= chip", async () => {
    mount("/audit?object=SO-1024");
    await screen.findByText("Mr Lim");
    fireEvent.change(screen.getByRole("combobox", { name: "Filter" }), { target: { value: "Material Planning" } });
    expect(await screen.findByText("No audit records match")).toBeInTheDocument();
    expect(screen.getByText("Try another source feature or clear the current search.")).toBeInTheDocument();
    expect(h.calls.eq).toContainEqual(["feature", "Material Planning"]);
    expect(h.calls.eq).toContainEqual(["object", "SO-1024"]);
    expect(screen.getByRole("button", { name: "Remove filter SO-1024" })).toBeInTheDocument();
  });

  it("loads 50 rows at a time, newest first, with Load more", async () => {
    h.state.extra = Array.from({ length: 52 }, (_, i) => ({
      id: 100 + i, object: `X-${i}`, feature: "Material Planning", action: "Bulk", actor_name: "Mai",
      actor_role: "planning_supervisor", original: null, effective: null, reason: null, view: "audit",
      created_at: new Date(Date.UTC(2026, 9, 1, 0, i)).toISOString(),
    }));
    mount("/audit");
    await screen.findByText("Mr Lim");
    expect(screen.getAllByRole("row")).toHaveLength(51);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(56));
    expect(objects().slice(0, 3)).toEqual(["SO-1024", "SO-1024", "SO-26041"]);
    expect(objects().at(-1)).toBe("X-0");
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("translates the controls", async () => {
    mount("/audit", "vi");
    await screen.findByText("Mr Lim");
    expect(screen.getByPlaceholderText("Tìm người thực hiện, đối tượng hoặc thao tác...")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Tất cả tính năng" })).toBeInTheDocument();
  });
});

describe("auditSearchFilter", () => {
  it("quotes the pattern and escapes LIKE wildcards, quotes and backslashes", () => {
    expect(auditSearchFilter("a_b%")).toBe(
      'actor_name.ilike."*a\\\\_b\\\\%*",object.ilike."*a\\\\_b\\\\%*",action.ilike."*a\\\\_b\\\\%*"',
    );
    expect(auditSearchFilter('x,"y)')).toBe(
      'actor_name.ilike."*x,\\"y)*",object.ilike."*x,\\"y)*",action.ilike."*x,\\"y)*"',
    );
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
  it("reports a 'no active profile' refusal so the account is re-checked", async () => {
    const denied = vi.fn();
    const stop = onAccessDenied(denied);
    h.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "not allowed: no active profile" } } as never);
    await expect(logAction({ feature: "F", object: "O", action: "A", view: "audit" })).rejects.toBeTruthy();
    expect(denied).toHaveBeenCalledTimes(1);
    stop();
  });
  it("throws when the procedure fails", async () => {
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: "no" } } as never);
    await expect(logAction({ feature: "F", object: "O", action: "A", view: "audit" })).rejects.toBeTruthy();
  });
});
