import { Icon } from "./Icon";

export const Toast = ({ message }: { message: string }) => (
  <div className="toast" role="status">
    <Icon name="check" />
    <span>{message}</span>
  </div>
);
