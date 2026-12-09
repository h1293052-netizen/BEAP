import { useRef } from "react";
import { useAutoTranslate } from "../../i18n";
import { Badge, Button, Card, Empty, Icon } from "../../ui";
import { PageHeader } from "../shared/PageHeader";
import { Searchbar } from "../shared/Searchbar";
import { useDemo } from "../demo/DemoStore";

/** The prototype's Approvals view, moved unchanged onto the demo store. */
export function ApprovalsPage() {
  const {
    scenario,
    approval,
    activeIssues,
    navigate,
    lang,
  } = useDemo();
  const rootRef = useRef<HTMLDivElement>(null);
  useAutoTranslate(rootRef, lang);

  const Approvals = () => (
    <>
      <PageHeader />
      <Searchbar placeholder="Search submitted document sets..." />
      <Card>
        {scenario === "Empty approval queue" || approval !== "pending" ? (
          <Empty
            title="No items awaiting approval"
            body="Document sets appear here only after all review issues are resolved and submitted."
            action={
              <Button variant="secondary" onClick={() => navigate("crosscheck")}>
                Open cross-check queue
              </Button>
            }
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Submitted by</th>
                  <th>Evidence</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr className="row-link" onClick={() => navigate("approval-detail")}>
                  <td>
                    <b>SO-1024</b>
                    <small>Customer A · 4 documents</small>
                  </td>
                  <td>
                    Grace<small>Shipping staff</small>
                  </td>
                  <td>
                    {lang === "vi"
                      ? `${activeIssues.length} khác biệt đã rà soát`
                      : `${activeIssues.length} differences reviewed`}
                  </td>
                  <td>18 Nov · 10:24 SGT</td>
                  <td>
                    <Badge tone="amber">Pending approval</Badge>
                  </td>
                  <td>
                    <Icon name="chevron" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );

  return (
    <div className="page-root" ref={rootRef} key={lang}>
      {Approvals()}
    </div>
  );
}
