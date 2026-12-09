import type { ImportKind, ImportRow } from "../../domain/import";
import type { Json } from "../../lib/database.types";
import { reportIfAccessDenied } from "../../auth/accessDenied";
import { supabase } from "../../lib/supabase";
import { logAction } from "../audit/api";

export type ImportResult = { inserted: number; updated: number };

/** Sends validated rows to public.import_master_data. Server errors ("row N: ...") are thrown as-is. */
export async function importMasterData(kind: ImportKind, rows: ImportRow[]): Promise<ImportResult> {
  const { data, error } = await supabase.rpc("import_master_data", { kind, rows: rows as Json });
  if (error) throw reportIfAccessDenied(error);
  const r = data as { inserted?: number; updated?: number } | null;
  return { inserted: r?.inserted ?? 0, updated: r?.updated ?? 0 };
}

/** Records one completed import in the audit log. */
export function logImport(kind: ImportKind, result: ImportResult, fileName: string): Promise<void> {
  return logAction({
    feature: "Data import",
    object: kind,
    action: "Imported",
    effective: `${result.inserted} added, ${result.updated} updated`,
    reason: fileName,
    view: "import",
  });
}
