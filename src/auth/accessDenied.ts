/**
 * Lets feature code report "access denied" errors from the database so the
 * auth provider re-checks the profile (an account disabled during a session
 * then shows the Account disabled screen instead of a broken page).
 *
 * Plain module state, so non-React code (API helpers) can report too. The
 * AuthProvider registers the listener while it is mounted.
 */

type ErrorLike = { code?: unknown; message?: unknown } | null | undefined;

/** Postgres insufficient_privilege (42501), or the procedures' "no active profile" refusal. */
export function isAccessDenied(error: unknown): boolean {
  const e = error as ErrorLike;
  if (!e || typeof e !== "object") return false;
  if (e.code === "42501") return true;
  return typeof e.message === "string" && /no active profile/i.test(e.message);
}

let listener: (() => void) | null = null;

/** Registers the function to run on an access-denied report; returns an unregister function. */
export function onAccessDenied(fn: () => void): () => void {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}

/** Reports `error` if it is an access-denied error. Returns the error, for `throw reportIfAccessDenied(e)`. */
export function reportIfAccessDenied<E>(error: E): E {
  if (isAccessDenied(error)) listener?.();
  return error;
}
