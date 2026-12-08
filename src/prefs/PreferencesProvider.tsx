import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "../auth/AuthProvider";
import { I18nProvider, type Lang } from "../i18n";
import type { Database } from "../lib/database.types";
import { supabase } from "../lib/supabase";

export type Theme = "light" | "dark";
export type TextSize = "small" | "default" | "large" | "extra-large";

export type Prefs = {
  lang: Lang;
  theme: Theme;
  textSize: TextSize;
  notifyActivity: boolean;
  notifyPlanning: boolean;
  weeklyEmail: boolean;
};
export type PreferencesValue = Prefs & { update(patch: Partial<Prefs>): Promise<void> };

export const TEXT_SCALES: Record<TextSize, number> = {
  small: 0.9,
  default: 1,
  large: 1.15,
  "extra-large": 1.3,
};

const STORAGE_KEY = "kodaflow.prefs";
const DEFAULTS: Prefs = {
  lang: "en",
  theme: "light",
  textSize: "default",
  notifyActivity: true,
  notifyPlanning: true,
  weeklyEmail: false,
};

function readLocal(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return { ...DEFAULTS, ...raw };
  } catch {
    return DEFAULTS;
  }
}

const COLUMN = {
  lang: "lang",
  theme: "theme",
  textSize: "text_size",
  notifyActivity: "notify_activity",
  notifyPlanning: "notify_planning",
  weeklyEmail: "weekly_email",
} as const;

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function usePreferences(): PreferencesValue {
  const v = useContext(PreferencesContext);
  if (!v) throw new Error("usePreferences must be used inside <PreferencesProvider>");
  return v;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>(readLocal);

  // Follow the signed-in profile; fall back to the stored signed-out prefs.
  useEffect(() => {
    if (profile) {
      setPrefs({
        lang: profile.lang as Lang,
        theme: profile.theme as Theme,
        textSize: profile.text_size as TextSize,
        notifyActivity: profile.notify_activity,
        notifyPlanning: profile.notify_planning,
        weeklyEmail: profile.weekly_email,
      });
    } else {
      setPrefs(readLocal());
    }
  }, [profile]);

  // Apply to <html>. `dark` plus `text-size-*` classes cover class-based CSS;
  // --text-scale drives the calc() font sizes in app.css.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", prefs.theme === "dark");
    root.style.setProperty("--text-scale", String(TEXT_SCALES[prefs.textSize]));
  }, [prefs.theme, prefs.textSize]);

  const update = useCallback(
    async (patch: Partial<Prefs>) => {
      setPrefs((p) => ({ ...p, ...patch }));
      if (profile) {
        const row: Database["public"]["Tables"]["profiles"]["Update"] = {};
        for (const [k, v] of Object.entries(patch))
          (row as Record<string, unknown>)[COLUMN[k as keyof Prefs]] = v;
        const { error } = await supabase
          .from("profiles")
          .update(row)
          .eq("id", profile.id);
        if (error) throw error;
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readLocal(), ...patch }));
      }
    },
    [profile],
  );

  const value = useMemo(() => ({ ...prefs, update }), [prefs, update]);
  return (
    <PreferencesContext.Provider value={value}>
      <I18nProvider lang={prefs.lang}>{children}</I18nProvider>
    </PreferencesContext.Provider>
  );
}
