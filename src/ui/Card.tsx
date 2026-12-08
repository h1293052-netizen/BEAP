import type React from "react";

export const Card = ({
  children,
  className = "",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) => (
  <div className={`card ${className} ${onClick ? "clickable" : ""}`} onClick={onClick}>
    {children}
  </div>
);
