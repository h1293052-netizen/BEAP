import type React from "react";
import { viewTitles } from "../../app/access";
import { useDemo } from "../demo/DemoStore";

/** The prototype's page header: the current view's title and subtitle, plus actions. */
export const PageHeader = ({ eyebrow, actions }: { eyebrow?: string; actions?: React.ReactNode }) => {
  const { tr, view, subtitles } = useDemo();
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{tr(viewTitles[view])}</h1>
        <p>{subtitles[view]}</p>
      </div>
      <div className="header-actions">{actions}</div>
    </div>
  );
};
