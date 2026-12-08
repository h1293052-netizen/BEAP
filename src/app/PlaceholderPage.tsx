import { useT } from "../i18n";
import { Empty } from "../ui";
import { viewTitles, type View } from "./access";

/** Temporary page for each route until the real screens move in (Tasks 10–12). */
export function PlaceholderPage({ view }: { view: View }) {
  const t = useT();
  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t(viewTitles[view])}</h1>
        </div>
      </div>
      <Empty
        icon="clock"
        title={t("Not set up yet")}
        body={t("This page will be available in a later update.")}
      />
    </>
  );
}
