import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Empty, ErrorState } from "../ui";
import { useT } from "../i18n";
import { supabase } from "../lib/supabase";
import type { Database } from "../lib/database.types";
import { onAccessDenied, reportIfAccessDenied } from "./accessDenied";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type AuthStatus = "loading" | "signedOut" | "signedIn" | "disabled" | "error";

export type AuthValue = {
  status: AuthStatus;
  profile: Profile | null;
  signIn(
    email: string,
    password: string,
  ): Promise<{ error?: "invalid" | "disabled" | "unavailable" }>;
  signOut(): Promise<void>;
  /** Re-run the profile load after status "error". */
  retry(): void;
  /**
   * Replace the provider-owned profile (e.g. after saving preferences). Pass a
   * function to merge into the latest profile instead of one captured earlier.
   */
  setProfile(p: Profile | ((latest: Profile) => Profile)): void;
  /**
   * Feature code calls this with a failed request's error: an access-denied
   * error (42501, "no active profile") makes the provider re-check the
   * profile, so an account disabled mid-session shows Account disabled.
   */
  reportAccessError(error: unknown): void;
};

/** Visibility re-checks run at most this often. */
const RECHECK_MS = 60_000;

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}

/**
 * Maps a failed sign-in to what the user should be told. Only a client error
 * from the auth server (wrong credentials) is "invalid"; a network failure,
 * rate limit or server error is "unavailable".
 */
function signInFailure(error: { status?: number; code?: string; message?: string }): "invalid" | "unavailable" {
  if (error.code === "invalid_credentials" || error.code === "invalid_grant") return "invalid";
  const status = error.status ?? 0;
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) return "invalid";
  return "unavailable";
}

function sameProfile(a: Profile, b: Profile): boolean {
  const ka = Object.keys(a) as Array<keyof Profile>;
  return ka.length === Object.keys(b).length && ka.every((k) => Object.is(a[k], b[k]));
}

/** `error` is set for a failed query; a missing row is `{ profile: null, error: false }`. */
async function fetchProfile(userId: string): Promise<{ profile: Profile | null; error: boolean }> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) return { profile: null, error: true };
  return { profile: (data as Profile | null) ?? null, error: false };
}

async function audit(action: string, email: string) {
  await supabase.rpc("log_action", {
    feature: "Account",
    object: email,
    action,
    view: "dashboard",
  });
}

type SessionLike = { user: { id: string; email?: string } } | null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const email = useRef("");
  const signingIn = useRef(false);
  // Monotonic id: only the newest load/sign-in/sign-out may write state.
  const request = useRef(0);
  const lastSession = useRef<SessionLike>(null);
  const alive = useRef(true);
  const statusRef = useRef<AuthStatus>("loading");
  statusRef.current = status;
  const lastRecheck = useRef(0);
  const rechecking = useRef(false);

  // The latest profile, and a counter that moves whenever the app itself
  // changes it (a preference save), so a slower server read can be told apart.
  const profileRef = useRef<Profile | null>(null);
  const localEdits = useRef(0);

  const apply = useCallback((p: Profile | null) => {
    profileRef.current = p;
    setProfile(p);
    setStatus(!p ? "signedOut" : p.disabled ? "disabled" : "signedIn");
  }, []);

  const setProfileValue = useCallback<AuthValue["setProfile"]>(
    (p) => {
      localEdits.current++;
      if (typeof p !== "function") return apply(p);
      const latest = profileRef.current;
      if (!latest) return;
      const next = p(latest);
      profileRef.current = next;
      setProfile(next);
    },
    [apply],
  );

  /**
   * Applies a profile read from the server. Unchanged reads keep the current
   * object; a non-disabled read that began before a local save is dropped as
   * possibly stale. Disabled or missing always lock.
   */
  const applyFetched = useCallback(
    (p: Profile | null, editsAtStart: number) => {
      const current = profileRef.current;
      if (current && p && sameProfile(current, p)) return;
      if (current && p && !p.disabled && editsAtStart !== localEdits.current) return;
      apply(p);
    },
    [apply],
  );

  const load = useCallback(
    async (session: SessionLike) => {
      const id = ++request.current;
      lastSession.current = session;
      if (!session) {
        email.current = "";
        apply(null);
        return;
      }
      email.current = session.user.email ?? "";
      const edits = localEdits.current;
      const { profile: p, error } = await fetchProfile(session.user.id);
      if (!alive.current || id !== request.current) return;
      if (error) {
        profileRef.current = null;
        setProfile(null);
        setStatus("error");
      } else applyFetched(p, edits);
    },
    [apply, applyFetched],
  );

  /**
   * Re-reads the signed-in user's profile without leaving the app. A disabled
   * or missing profile shows Account disabled; a failed read changes nothing.
   */
  const recheck = useCallback(async () => {
    const session = lastSession.current;
    if (!session || rechecking.current) return;
    if (statusRef.current !== "signedIn" && statusRef.current !== "disabled") return;
    rechecking.current = true;
    lastRecheck.current = Date.now();
    const id = request.current;
    const edits = localEdits.current;
    try {
      const { profile: p, error } = await fetchProfile(session.user.id);
      if (!alive.current || id !== request.current || error) return;
      const current = profileRef.current;
      if (!p) {
        profileRef.current = null;
        setProfile(null);
        setStatus("disabled");
      } else if (current && sameProfile(current, p)) {
        // Nothing changed: keep the same object so nothing downstream resets.
      } else if (current && !p.disabled && edits !== localEdits.current) {
        // The read began before a local save committed: it may be older than
        // what the app holds, so it must not replace the profile.
      } else apply(p);
    } finally {
      rechecking.current = false;
    }
  }, [apply]);

  const throttledRecheck = useCallback(() => {
    if (Date.now() - lastRecheck.current < RECHECK_MS) return;
    void recheck();
  }, [recheck]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") throttledRecheck();
    };
    document.addEventListener("visibilitychange", onVisible);
    const stop = onAccessDenied(() => void recheck());
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      stop();
    };
  }, [recheck, throttledRecheck]);

  useEffect(() => {
    alive.current = true;
    void supabase.auth.getSession().then(({ data }) => {
      // A newer event (e.g. SIGNED_OUT) may already have been handled.
      if (request.current === 0) void load(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        request.current++;
        lastSession.current = null;
        email.current = "";
        apply(null);
      } else if (event === "SIGNED_IN" && !signingIn.current) {
        // Defer: never call supabase from inside the auth callback synchronously.
        setTimeout(() => void load(session), 0);
      } else if (event === "TOKEN_REFRESHED" && session) {
        lastSession.current = session;
        setTimeout(() => void recheck(), 0);
      }
    });
    return () => {
      alive.current = false;
      data.subscription.unsubscribe();
    };
  }, [apply, load, recheck]);

  const retry = useCallback(() => {
    setStatus("loading");
    void load(lastSession.current);
  }, [load]);

  const signIn = useCallback<AuthValue["signIn"]>(
    async (rawEmail, password) => {
      signingIn.current = true;
      const id = ++request.current;
      try {
        let data, error;
        try {
          ({ data, error } = await supabase.auth.signInWithPassword({ email: rawEmail, password }));
        } catch {
          return { error: "unavailable" };
        }
        if (error) return { error: signInFailure(error) };
        if (!data.session) return { error: "unavailable" };
        const { profile: p, error: fetchError } = await fetchProfile(data.session.user.id);
        if (fetchError || !p || p.disabled) {
          await supabase.auth.signOut();
          if (id === request.current) apply(null);
          return { error: fetchError ? "unavailable" : "disabled" };
        }
        if (id !== request.current) return { error: "invalid" };
        email.current = data.session.user.email ?? rawEmail;
        lastSession.current = data.session;
        apply(p);
        await audit("Signed in", email.current);
        return {};
      } finally {
        signingIn.current = false;
      }
    },
    [apply],
  );

  const signOut = useCallback(async () => {
    request.current++;
    try {
      if (email.current) await audit("Signed out", email.current);
    } finally {
      await supabase.auth.signOut();
      request.current++;
      lastSession.current = null;
      apply(null);
    }
  }, [apply]);

  const reportAccessError = useCallback((error: unknown) => void reportIfAccessDenied(error), []);

  const value = useMemo(
    () => ({ status, profile, signIn, signOut, retry, setProfile: setProfileValue, reportAccessError }),
    [status, profile, signIn, signOut, retry, setProfileValue, reportAccessError],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthError() {
  const t = useT();
  const { retry } = useAuth();
  return (
    <ErrorState
      title={t("Could not load your account")}
      body={t("Check your connection and try again.")}
      onRetry={retry}
    />
  );
}

export function AccountDisabled() {
  const t = useT();
  const { signOut } = useAuth();
  return (
    <Empty
      icon="alert"
      title={t("Account disabled")}
      body={t("Your account is disabled. Contact your administrator.")}
      action={
        <button type="button" className="btn secondary" onClick={() => void signOut()}>
          {t("Sign out")}
        </button>
      }
    />
  );
}
