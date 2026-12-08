import { Button } from "./Button";

export const ErrorState = ({
  title,
  body,
  onRetry,
}: {
  title: string;
  body: string;
  onRetry?: () => void;
}) => (
  <div className="error-state" role="alert">
    <h3>{title}</h3>
    <p>{body}</p>
    {onRetry && (
      <Button variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    )}
  </div>
);
