import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthProvider";
import { reportIfAccessDenied } from "../../auth/accessDenied";
import type { View } from "../../app/access";
import type { Database } from "../../lib/database.types";
import { afterCursor, PAGE_SIZE, toPage, type Cursor } from "../../lib/keyset";
import { supabase } from "../../lib/supabase";

export type AuditRow = Database["public"]["Tables"]["audit_log"]["Row"];

export type AuditEntry = {
  feature: string;
  object: string;
  action: string;
  original?: string;
  effective?: string;
  reason?: string;
  view: View;
};

/** Appends an audit record through the public.log_action procedure. */
export async function logAction(e: AuditEntry): Promise<void> {
  const { error } = await supabase.rpc("log_action", {
    feature: e.feature,
    object: e.object,
    action: e.action,
    original: e.original,
    effective: e.effective,
    reason: e.reason,
    view: e.view,
  });
  if (error) throw reportIfAccessDenied(error);
}

/** "All features" in the feature filter means no feature filter. */
export const ALL_FEATURES = "All features";
export const auditFeatures = [ALL_FEATURES, "AI Document Checking", "Material Planning"];

export type AuditFilter = { object?: string; feature?: string; search?: string };

/**
 * PostgREST `or` filter: `term` appears (case-insensitively) in the actor
 * name, object or action. LIKE wildcards and backslashes in the term are
 * escaped so they match literally (PostgREST still treats `*` as a
 * wildcard), and the pattern is double-quoted so commas, dots and
 * parentheses cannot break the filter syntax.
 */
export function auditSearchFilter(term: string): string {
  const like = term.replace(/[\\%_]/g, (c) => `\\${c}`);
  const quoted = `"*${like.replace(/["\\]/g, (c) => `\\${c}`)}*"`;
  return ["actor_name", "object", "action"].map((col) => `${col}.ilike.${quoted}`).join(",");
}

type AuditPage = { items: AuditRow[]; next: Cursor | null };

/**
 * Audit rows for the workspace, newest first, PAGE_SIZE at a time. Every
 * filter runs on the server: `object` and `feature` exactly, `search` over
 * actor name, object and action.
 */
export function useAuditLog(filter: AuditFilter) {
  const { profile } = useAuth();
  const object = filter.object || null;
  const feature = filter.feature && filter.feature !== ALL_FEATURES ? filter.feature : null;
  const search = filter.search?.trim() || null;
  const q = useInfiniteQuery({
    queryKey: ["audit", profile?.id, object, feature, search],
    enabled: !!profile,
    initialPageParam: null as Cursor | null,
    getNextPageParam: (last: AuditPage) => last.next,
    queryFn: async ({ pageParam }): Promise<AuditPage> => {
      let query = supabase.from("audit_log").select("*");
      if (object) query = query.eq("object", object);
      if (feature) query = query.eq("feature", feature);
      if (search) query = query.or(auditSearchFilter(search));
      if (pageParam) query = query.or(afterCursor(pageParam));
      const { data, error } = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE_SIZE + 1);
      if (error) throw reportIfAccessDenied(error);
      return toPage(data ?? []);
    },
  });
  const rows = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  return { ...q, rows };
}
