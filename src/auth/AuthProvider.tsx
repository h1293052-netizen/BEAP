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
  /** Replace the provider-owned profile (e.g. after saving preferences). */
  setProfile(p: Profile): void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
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
    original: "",
    effective: "",
    reason: "",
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

  const apply = useCallback((p: Profile | null) => {
    setProfile(p);
    setStatus(!p ? "signedOut" : p.disabled ? "disabled" : "signedIn");
  }, []);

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
      const { profile: p, error } = await fetchProfile(session.user.id);
      if (!alive.current || id !== request.current) return;
      if (error) {
        setProfile(null);
        setStatus("error");
      } else apply(p);
    },
    [apply],
  );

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
      }
    });
    return () => {
      alive.current = false;
      data.subscription.unsubscribe();
    };
  }, [apply, load]);

  const retry = useCallback(() => {
    setStatus("loading");
    void load(lastSession.current);
  }, [load]);

  const signIn = useCallback<AuthValue["signIn"]>(
    async (rawEmail, password) => {
      signingIn.current = true;
      const id = ++request.current;
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: rawEmail,
          password,
        });
        if (error || !data.session) return { error: "invalid" };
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

  const value = useMemo(
    () => ({ status, profile, signIn, signOut, retry, setProfile: apply }),
    [status, profile, signIn, signOut, retry, apply],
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
