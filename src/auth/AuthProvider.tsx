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
import { Empty } from "../ui";
import { useT } from "../i18n";
import { supabase } from "../lib/supabase";
import type { Database } from "../lib/database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type AuthStatus = "loading" | "signedOut" | "signedIn" | "disabled";

export type AuthValue = {
  status: AuthStatus;
  profile: Profile | null;
  signIn(email: string, password: string): Promise<{ error?: "invalid" | "disabled" }>;
  signOut(): Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
  return (data as Profile | null) ?? null;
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const email = useRef("");
  const signingIn = useRef(false);

  const apply = useCallback((p: Profile | null) => {
    setProfile(p);
    setStatus(!p ? "signedOut" : p.disabled ? "disabled" : "signedIn");
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async (session: { user: { id: string; email?: string } } | null) => {
      if (!session) {
        email.current = "";
        if (alive) apply(null);
        return;
      }
      email.current = session.user.email ?? "";
      const p = await fetchProfile(session.user.id);
      if (alive) apply(p);
    };
    void supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        email.current = "";
        apply(null);
      } else if (event === "SIGNED_IN" && !signingIn.current) {
        // Defer: never call supabase from inside the auth callback synchronously.
        setTimeout(() => void load(session), 0);
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [apply]);

  const signIn = useCallback<AuthValue["signIn"]>(
    async (rawEmail, password) => {
      signingIn.current = true;
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: rawEmail,
          password,
        });
        if (error || !data.session) return { error: "invalid" };
        const p = await fetchProfile(data.session.user.id);
        if (!p || p.disabled) {
          await supabase.auth.signOut();
          apply(null);
          return { error: "disabled" };
        }
        email.current = data.session.user.email ?? rawEmail;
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
    try {
      if (email.current) await audit("Signed out", email.current);
    } finally {
      await supabase.auth.signOut();
      apply(null);
    }
  }, [apply]);

  const value = useMemo(
    () => ({ status, profile, signIn, signOut }),
    [status, profile, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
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
