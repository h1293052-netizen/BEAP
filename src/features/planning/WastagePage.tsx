import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Card, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Wastage view, moved unchanged onto the demo store. */
export function WastagePage() {
  const {
    scenario,
    setSelectedWastageMaterial,
    setManualWasteRate,
    draftWasteRates,
    approvedWasteRates,
    usageRecords,
    wastageMaterials,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Wastage = () => (
    <>
      <PageHeader />
      <Card>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Material / scope</th>
                <th>Approved rate</th>
                <th>Suggestion</th>
                <th>Evidence</th>
                <th>Freshness</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {wastageMaterials.map((material) => {
                const evidence =
                  scenario === "No usage data" && material.id === "MAT-OAK-PNL"
                    ? 0
                    : material.id === "MAT-OAK-PNL"
                      ? usageRecords.length
                      : 2;
                const draft = draftWasteRates[material.id];
                return (
                  <tr
                    className="row-link"
                    key={material.id}
                    onClick={() => {
                      setSelectedWastageMaterial(material.id);
                      setManualWasteRate(
                        String(draft !== null ? draft * 100 : material.suggestion),
                      );
                      navigate("wastage-review");
                    }}
                  >
                    <td>
                      <b>{material.id}</b>
                      <small>{material.label}</small>
                    </td>
                    <td>
                      <b>{approvedWasteRates[material.id] * 100}%</b>
                    </td>
                    <td>
                      {evidence ? `${material.suggestion}% calculated suggestion` : "No usage data"}
                    </td>
                    <td>{evidence} records</td>
                    <td>14–17 Nov 2026</td>
                    <td>
                      <Badge tone={draft !== null ? "amber" : "green"}>
                        {draft !== null ? `Draft ${draft * 100}%` : "Approved parameter"}
                      </Badge>
                    </td>
                    <td>
                      <Icon name="chevron" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="info-box wide">
        <b>Planning uses approved versions only</b>
        <p>
          A suggestion or manual draft does not affect planning until Mai approves that material.
        </p>
      </div>
    </>
  );

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Wastage()}
    </div>
  );
}
