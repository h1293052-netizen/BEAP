import { allViews, pathFor, type View } from "../app/access";

const PARAMS = ["issueId", "orderRef", "materialId", "requisitionId"];

/**
 * URL for a stored `view` name. Detail views need a param, which the row's
 * object supplies (SO-26041, MR-26010, ...). Unknown views fall back to the dashboard.
 */
export function rowPath(view: string | null, object: string | null): string {
  if (!view || !(allViews as string[]).includes(view)) return pathFor("dashboard");
  const value = object ?? "";
  const params: Record<string, string> = {};
  for (const p of PARAMS) params[p] = value;
  try {
    return pathFor(view as View, params);
  } catch {
    return pathFor("dashboard");
  }
}
