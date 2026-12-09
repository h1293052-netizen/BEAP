import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { useOptionalDemo } from "../features/demo/DemoStore";
import { useT } from "../i18n";
import { Button, Empty } from "../ui";
import {
  accessTooltipKey,
  pathFor,
  requiredRoleFor,
  roleLabels,
  viewTitles,
  type View,
} from "./access";

/** The prototype's AccessDenied screen (src/App.tsx:7882). */
export function LockedView({ view }: { view: View }) {
  const t = useT();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { orderRef = "" } = useParams();
  const demo = useOptionalDemo();

  if (view === "approval-detail" && profile?.role === "shipping_staff") {
    return (
      <>
        <div className="page-header">
          <div>
            <h1>{t(viewTitles[view])}</h1>
          </div>
        </div>
        <Empty
          title={t("You can't approve your own check")}
          body={t(
            "Shipping staff prepared the {orderRef} review, so someone independent has to approve it. The Shipping head makes the approval decision.",
            { orderRef },
          )}
          action={
            <Button
              onClick={() =>
                navigate(demo ? demo.pathForView("crosscheck-detail") : pathFor("crosscheck"))
              }
            >
              {t("Back to cross-check")}
            </Button>
          }
          icon="alert"
        />
      </>
    );
  }

  return (
    <Empty
      title={t("You don't have access to this page")}
      body={t(accessTooltipKey, { role: t(roleLabels[requiredRoleFor(view)]) })}
      action={<Button onClick={() => navigate(pathFor("dashboard"))}>{t("Back to dashboard")}</Button>}
      icon="lock"
    />
  );
}
