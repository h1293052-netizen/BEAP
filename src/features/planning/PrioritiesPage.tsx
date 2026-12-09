import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Field, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Priorities view, moved unchanged onto the demo store. */
export function PrioritiesPage() {
  const {
    priorityWeights,
    setPriorityWeights,
    priorityReason,
    setPriorityReason,
    log,
    success,
    openRequirement,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Priorities = () => {
    const weightTotal = priorityWeights.customer + priorityWeights.penalty + priorityWeights.due;
    const weightsValid = weightTotal === 100;
    const rankedOrders = [
      {
        id: "SO-26041",
        customer: "Customer A · 40 oak tables",
        date: "20 Nov",
        customerScore: 90,
        penaltyScore: 100,
        dueScore: 100,
        penalty: true,
        reason:
          "Important customer · late-delivery penalty · earliest need date · material shortage",
        tone: "red",
      },
      {
        id: "SO-26042",
        customer: "Customer B · 20 chairs",
        date: "22 Nov",
        customerScore: 100,
        penaltyScore: 0,
        dueScore: 67,
        penalty: false,
        reason: "Top customer · no late-delivery penalty · materials ready",
        tone: "green",
      },
      {
        id: "SO-26043",
        customer: "Customer C · 10 cushions",
        date: "24 Nov",
        customerScore: 50,
        penaltyScore: 0,
        dueScore: 33,
        penalty: false,
        reason: "Depends on confirmed fabric delivery",
        tone: "amber",
      },
    ]
      .map((order) => ({
        ...order,
        score:
          (order.customerScore * priorityWeights.customer +
            order.penaltyScore * priorityWeights.penalty +
            order.dueScore * priorityWeights.due) /
          100,
      }))
      .sort((a, b) => b.score - a.score);
    const sliders = [
      ["customer", "Customer importance"],
      ["penalty", "Penalty risk"],
      ["due", "Due date"],
    ] as const;
    return (
      <>
        <PageHeader />
        <Card className="priority-weights-card">
          <div className="section-head">
            <div>
              <h3>Priority weights</h3>
              <p>Ranking updates immediately as the three factors change.</p>
            </div>
            <Badge tone={weightsValid ? "green" : "red"}>{weightTotal}%</Badge>
          </div>
          <div className="priority-sliders">
            {sliders.map(([key, label]) => (
              <label key={key}>
                <span>
                  <b>{label}</b>
                  <strong>{priorityWeights[key]}%</strong>
                </span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={priorityWeights[key]}
                  onChange={(event) =>
                    setPriorityWeights((weights) => ({
                      ...weights,
                      [key]: Number(event.target.value),
                    }))
                  }
                />
              </label>
            ))}
          </div>
          {!weightsValid && <small className="validation">Weights must add up to 100%.</small>}
          <div className="priority-save-row">
            <Field label="Reason for changing weights (required)">
              <input
                value={priorityReason}
                onChange={(event) => setPriorityReason(event.target.value)}
                placeholder="Explain the planning decision…"
              />
            </Field>
            <Button
              disabled={!weightsValid || !priorityReason.trim()}
              onClick={() => {
                log(
                  "Saved production priority weights",
                  "Production priorities",
                  "Material Planning",
                  "priorities",
                  {
                    effective: `Customer ${priorityWeights.customer}% · Penalty ${priorityWeights.penalty}% · Due date ${priorityWeights.due}%`,
                    reason: priorityReason.trim(),
                  },
                );
                success("Priority weights saved to Audit Logs");
                setPriorityReason("");
              }}
            >
              Save weights
            </Button>
          </div>
        </Card>
        <div className="alert info">
          <Icon name="alert" />
          <div>
            <b>How priority is determined</b>
            <p>
              Customer importance, penalty risk and due date use the saved weighting model. Material
              sufficiency alone cannot guarantee shipping dates.
            </p>
          </div>
        </div>
        <div className="priority-list">
          {rankedOrders.map((order, index) => (
            <Card
              className="priority-card"
              key={order.id}
              onClick={() => openRequirement(order.id, "priorities")}
            >
              <span className="priority-number">{index + 1}</span>
              <div className="priority-main">
                <h3>{order.id}</h3>
                <p>{order.customer}</p>
              </div>
              <div>
                <small>Material need date</small>
                <b>{order.date}</b>
              </div>
              <div>
                <small>Penalty flag</small>
                <b>{order.penalty ? "Yes" : "No"}</b>
              </div>
              <div>
                <small>Score</small>
                <b>{order.score.toFixed(1)}</b>
              </div>
              <div>
                <small>Reason</small>
                <span>
                  <Badge tone={order.tone}>{order.reason}</Badge>
                </span>
              </div>
              <Icon name="chevron" />
            </Card>
          ))}
        </div>
      </>
    );
  };

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Priorities()}
    </div>
  );
}
