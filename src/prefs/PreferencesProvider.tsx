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
export type PreferencesValue = Prefs & { /** Never rejects: on failure the change is rolled back, onError is called and {error} returned. */
  update(patch: Partial<Prefs>): Promise<{ error?: Error }> };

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

export function PreferencesProvider({
  children,
  onError,
}: {
  children: ReactNode;
  /** Called when saving fails (e.g. show a toast). */
  onError?: (error: Error) => void;
}) {
  const { profile, setProfile } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>(readLocal);

  // Last values the server confirmed, and saves still in flight (oldest first).
  const confirmed = useRef<Prefs>(prefs);
  const pending = useRef<Array<Partial<Prefs>>>([]);
  const profileId = useRef<string | null>(null);
  profileId.current = profile?.id ?? null;

  // Follow the signed-in profile; fall back to the stored signed-out prefs.
  // Saves still in flight stay on top so a profile update cannot flick them back.
  useEffect(() => {
    if (profile) {
      const base: Prefs = {
        lang: profile.lang as Lang,
        theme: profile.theme as Theme,
        textSize: profile.text_size as TextSize,
        notifyActivity: profile.notify_activity,
        notifyPlanning: profile.notify_planning,
        weeklyEmail: profile.weekly_email,
      };
      confirmed.current = base;
      setPrefs(pending.current.reduce<Prefs>((acc, patch) => ({ ...acc, ...patch }), base));
    } else {
      pending.current = [];
      confirmed.current = readLocal();
      setPrefs(confirmed.current);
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
    async (patch: Partial<Prefs>): Promise<{ error?: Error }> => {
      setPrefs((p) => ({ ...p, ...patch }));
      const id = profileId.current;
      if (!id) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readLocal(), ...patch }));
        return {};
      }
      const row: Database["public"]["Tables"]["profiles"]["Update"] = {};
      for (const [k, v] of Object.entries(patch))
        (row as Record<string, unknown>)[COLUMN[k as keyof Prefs]] = v;
      pending.current.push(patch);
      const settle = () => {
        pending.current = pending.current.filter((x) => x !== patch);
      };
      try {
        const { error } = await supabase.from("profiles").update(row).eq("id", id);
        if (error) throw error;
        confirmed.current = { ...confirmed.current, ...patch };
        // Merge into the latest profile (not the one captured when the save
        // began), so overlapping saves and later loads cannot revert it.
        setProfile((latest) => ({ ...latest, ...row }) as typeof latest);
        settle();
        return {};
      } catch (e) {
        settle();
        // Only this save's fields go back, to their last confirmed values.
        const back: Partial<Prefs> = {};
        for (const k of Object.keys(patch) as Array<keyof Prefs>)
          (back as Record<string, unknown>)[k] = confirmed.current[k];
        setPrefs((p) => ({ ...p, ...back }));
        const err = e instanceof Error ? e : new Error("Could not save preferences");
        onError?.(err);
        return { error: err };
      }
    },
    [setProfile, onError],
  );

  const value = useMemo(() => ({ ...prefs, update }), [prefs, update]);
  return (
    <PreferencesContext.Provider value={value}>
      <I18nProvider lang={prefs.lang}>{children}</I18nProvider>
    </PreferencesContext.Provider>
  );
}
