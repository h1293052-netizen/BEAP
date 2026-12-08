import { useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { Button, Card, Icon } from "../ui";
import { useT } from "../i18n";
import { usePreferences } from "../prefs/PreferencesProvider";
import { useAuth } from "./AuthProvider";

const showDemoAccounts = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === "true";

const demoAccounts = [
  { email: "grace@kodaflow.demo", label: "Shipping staff" },
  { email: "lim@kodaflow.demo", label: "Shipping head" },
  { email: "minh@kodaflow.demo", label: "Production planner" },
  { email: "mai@kodaflow.demo", label: "Planning supervisor" },
  { email: "lan@kodaflow.demo", label: "Warehouse staff" },
];

type Errors = { email?: string; password?: string; form?: string };

/** Only same-origin absolute paths; anything else falls back to "/". */
const safeNext = (next: string | null) =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";

export function LoginPage() {
  const t = useT();
  const { lang, theme, update } = usePreferences();
  const { signIn, status } = useAuth();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const value = email.trim().toLowerCase();
    const next: Errors = {};
    if (!value) next.email = "Enter your work email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) next.email = "Enter a valid email.";
    if (!password) next.password = "Enter your password.";
    if (next.email || next.password) {
      setErrors(next);
      return;
    }
    setBusy(true);
    try {
      const { error } = await signIn(value, password);
      if (error === "invalid") setErrors({ form: "Email or password is incorrect." });
      else if (error === "unavailable")
        setErrors({ form: "Could not sign in right now. Try again." });
      else if (error === "disabled")
        setErrors({ form: "Your account is disabled. Contact your administrator." });
      // On success status becomes "signedIn" and the redirect below takes over.
    } finally {
      setBusy(false);
    }
  };

  if (status === "signedIn") return <Navigate to={safeNext(params.get("next"))} replace />;

  return (
    <div className={`app ${theme} login-shell`}>
      <button
        type="button"
        className="language login-language"
        onClick={() => void update({ lang: lang === "en" ? "vi" : "en" })}
      >
        {lang === "en" ? "EN" : "VI"}
        <Icon name="chevron" size={12} />
      </button>
      <Card className="login-card">
        <div className="login-brand">
          <span className="koda-wordmark">KODΛ</span>
          <small>KodaFlow · {t("Operations workspace")}</small>
        </div>
        <h1>{t("Sign in")}</h1>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          noValidate
        >
          <label className="login-field">
            <span>{t("Work email")}</span>
            <input
              type="email"
              autoComplete="username"
              value={email}
              aria-invalid={Boolean(errors.email)}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((e) => ({ ...e, email: undefined, form: undefined }));
              }}
            />
            {errors.email && <small className="validation">{t(errors.email)}</small>}
          </label>
          <label className="login-field">
            <span>{t("Password")}</span>
            <div className="password-input">
              <input
                type={show ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                aria-invalid={Boolean(errors.password)}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setErrors((e) => ({ ...e, password: undefined, form: undefined }));
                }}
              />
              <button type="button" onClick={() => setShow((v) => !v)}>
                <Icon name="eye" size={15} />
                {t(show ? "Hide" : "Show")}
              </button>
            </div>
            {errors.password && <small className="validation">{t(errors.password)}</small>}
          </label>
          {errors.form && (
            <div className="login-error" role="alert">
              {t(errors.form)}
            </div>
          )}
          <Button disabled={busy}>{t("Sign in")}</Button>
        </form>
        {showDemoAccounts && (
          <div className="demo-accounts">
            <b>{t("Demo accounts")}</b>
            {demoAccounts.map((account) => (
              <button
                type="button"
                key={account.email}
                onClick={() => {
                  setEmail(account.email);
                  setErrors({});
                }}
              >
                <span>
                  <b>{account.email}</b>
                  <small>{t(account.label)}</small>
                </span>
                <Icon name="chevron" size={14} />
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
