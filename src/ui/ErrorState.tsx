import { useT } from "../i18n";
import { Button } from "./Button";

export const ErrorState = ({
  title,
  body,
  onRetry,
}: {
  title: string;
  body: string;
  onRetry?: () => void;
}) => {
  const t = useT();
  return (
    <div className="error-state" role="alert">
      <h3>{title}</h3>
      <p>{body}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {t("Retry")}
        </Button>
      )}
    </div>
  );
};
