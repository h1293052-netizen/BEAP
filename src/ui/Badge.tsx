import type React from "react";

export const Badge = ({ tone = "neutral", children }: { tone?: string; children: React.ReactNode }) => (
  <span className={`badge ${tone}`}>
    <span className="badge-dot" />
    {children}
  </span>
);
