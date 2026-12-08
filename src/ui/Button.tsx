import type React from "react";
import { Icon } from "./Icon";

export const Button = ({
  children,
  variant = "primary",
  onClick,
  disabled = false,
  icon,
  title,
}: {
  children: React.ReactNode;
  variant?: string;
  onClick?: () => void;
  disabled?: boolean;
  icon?: string;
  title?: string;
}) => (
  <button className={`btn ${variant}`} onClick={onClick} disabled={disabled} title={title}>
    {icon && <Icon name={icon} size={16} />} {children}
  </button>
);
