import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthProvider";
import type { View } from "../../app/access";
import type { Database } from "../../lib/database.types";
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
    original: e.original ?? "",
    effective: e.effective ?? "",
    reason: e.reason ?? "",
    view: e.view,
  });
  if (error) throw error;
}

/** Audit rows for the workspace, newest first, optionally for a single object. */
export function useAuditLog(filter: { object?: string }) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["audit", profile?.id, filter.object ?? null],
    enabled: !!profile,
    queryFn: async (): Promise<AuditRow[]> => {
      let q = supabase.from("audit_log").select("*");
      if (filter.object) q = q.eq("object", filter.object);
      const { data, error } = await q
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
