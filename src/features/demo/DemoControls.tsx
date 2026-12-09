import { useT } from "../../i18n";
import { viInterface } from "../../i18n/viInterface";
import { Button, Field, Icon } from "../../ui";
import { scenarios, type Scenario } from "./data";
import { useDemo } from "./DemoStore";

/**
 * The prototype's "Demo controls" panel: load a scenario preset or reset the
 * sample data. Roles are not switched here: each demo account has its own login.
 */
export function DemoControls() {
  const { scenario, applyScenario, setModal, lang } = useDemo();
  return (
    <>
      <Field
        label="Scenario preset"
        hint="Loading a preset restores its explicitly labelled coherent sample state."
      >
        <select value={scenario} onChange={(e) => applyScenario(e.target.value as Scenario)}>
          {scenarios.map((s) => (
            <option key={s} value={s}>
              {lang === "vi" ? viInterface[s] || s : s}
            </option>
          ))}
        </select>
      </Field>
      <div className="danger-zone">
        <div>
          <b>Reset sample data</b>
          <p>Return all business records, notices and history to the selected preset.</p>
        </div>
        <Button variant="danger" onClick={() => setModal("reset")}>
          Reset…
        </Button>
      </div>
    </>
  );
}

/** Body of the reset confirmation. */
const resetWarning =
  "This restores the preset's business records and removes demo actions from this session. It also resets the shared demo history (audit log and notifications) for all demo accounts, so everyone's demo activity is removed. Your role and preferences stay unchanged.";

export function ResetConfirm() {
  const t = useT();
  const { scenario, lang } = useDemo();
  return (
    <>
      <div className="confirm-icon">
        <Icon name="alert" size={28} />
      </div>
      <h3>
        {lang === "vi"
          ? `Đặt lại về “${viInterface[scenario] || scenario}”?`
          : `Reset to “${scenario}”?`}
      </h3>
      <p>{t(resetWarning)}</p>
    </>
  );
}
