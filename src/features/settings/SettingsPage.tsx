import type { ReactNode } from "react";
import { viewTitles } from "../../app/access";
import { useT } from "../../i18n";
import {
  TEXT_SCALES,
  usePreferences,
  type Prefs,
  type TextSize,
} from "../../prefs/PreferencesProvider";
import { Card, Icon, useToast } from "../../ui";

const TEXT_SIZES: Array<{ value: TextSize; label: string }> = [
  { value: "small", label: "Small" },
  { value: "default", label: "Default" },
  { value: "large", label: "Large" },
  { value: "extra-large", label: "Extra large" },
];

export function SettingsPage() {
  const t = useT();
  const toast = useToast();
  const prefs = usePreferences();

  const save = async (patch: Partial<Prefs>) => {
    const { error } = await prefs.update(patch);
    // On failure the provider already rolled back and raised its onError toast.
    if (!error) toast.show("Settings saved");
  };

  const choice = (selected: boolean, onClick: () => void, title: string, sub: string): ReactNode => (
    <button className={selected ? "selected" : ""} onClick={onClick} aria-pressed={selected} key={title}>
      <b>{title}</b>
      <span>{sub}</span>
      <i>{selected && <Icon name="check" />}</i>
    </button>
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t(viewTitles.settings)}</h1>
        </div>
      </div>
      <div className="settings-layout">
        <Card>
          <h3>{t("Workspace language")}</h3>
          <p>
            {t(
              "Updates navigation, shared controls and active view labels. Original document content remains unchanged.",
            )}
          </p>
          <div className="choice-grid">
            {choice(
              prefs.lang === "en",
              () => void save({ lang: "en" }),
              "English",
              t("Default workspace language"),
            )}
            {choice(
              prefs.lang === "vi",
              () => void save({ lang: "vi" }),
              "Tiếng Việt",
              t("Vietnamese interface"),
            )}
          </div>
        </Card>
        <Card>
          <h3>{t("Display")}</h3>
          <p>{t("Choose a comfortable text size for the entire workspace.")}</p>
          <h4 className="settings-subhead">{t("Text size")}</h4>
          <div className="choice-grid text-size-grid">
            {TEXT_SIZES.map((o) =>
              choice(
                prefs.textSize === o.value,
                () => void save({ textSize: o.value }),
                t(o.label),
                `${Math.round(TEXT_SCALES[o.value] * 100)}%`,
              ),
            )}
          </div>
        </Card>
        <Card>
          <h3>{t("Appearance")}</h3>
          <p>{t("Theme applies to the entire KodaFlow workspace.")}</p>
          <div className="choice-grid">
            {choice(
              prefs.theme === "light",
              () => void save({ theme: "light" }),
              t("Light"),
              t("Warm off-white workspace"),
            )}
            {choice(
              prefs.theme === "dark",
              () => void save({ theme: "dark" }),
              t("Dark"),
              t("Lower-light workspace"),
            )}
          </div>
        </Card>
        <Card>
          <h3>{t("In-app notifications")}</h3>
          <p>{t("Essential warnings remain visible in business screens.")}</p>
          {(
            [
              ["notifyActivity", "Activity updates", "Approvals, returns and workflow changes"],
              ["notifyPlanning", "Planning updates", "Shortages, stock counts and parameter changes"],
              ["weeklyEmail", "Weekly email summary", "A weekly digest of activity in your workspace"],
            ] as const
          ).map(([key, title, sub]) => (
            <label className="toggle-row" key={key}>
              <div>
                <b>{t(title)}</b>
                <span>{t(sub)}</span>
              </div>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => void save({ [key]: e.target.checked })}
              />
            </label>
          ))}
        </Card>
      </div>
    </>
  );
}
