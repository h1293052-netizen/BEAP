import type React from "react";
import { Icon } from "./Icon";

export const Empty = ({
  title,
  body,
  action,
  icon = "check",
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  icon?: string;
}) => (
  <div className="empty">
    <div className={`empty-icon ${icon}`}>
      <Icon name={icon} size={24} />
    </div>
    <h3>{title}</h3>
    <p>{body}</p>
    {action}
  </div>
);
