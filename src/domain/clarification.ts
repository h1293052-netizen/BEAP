export type Issue = {
  id: string;
  doc: string;
  field: string;
  observed: string;
  expected: string;
  effective: string;
  reason: string;
  excerpt: string;
  impact: string;
};

export const fieldLabel = (field: string): string => (field === "SKU" ? "SKU" : field.toLowerCase());

export const clarificationDraft = (
  issue: Issue,
  ctx: { orderRef: string; customer: string; sender: string; recipients: { value: string; docs: string[] }[] },
): { to: string; subject: string; body: string } => {
  const field = fieldLabel(issue.field);
  return {
    to: ctx.recipients.find((recipient) => recipient.docs.includes(issue.doc))?.value ?? ctx.recipients[1]?.value ?? "",
    subject: `${ctx.orderRef}: please confirm ${field} on ${issue.doc}`,
    body: [
      "Hello,",
      "",
      `We are checking the shipping documents for order ${ctx.orderRef} (${ctx.customer}).`,
      "",
      `Document: ${issue.doc}`,
      `Field: ${issue.field}`,
      `Value on ${issue.doc}: ${issue.observed}`,
      `Value on our order record: ${issue.expected}`,
      "",
      `Could you please confirm which ${field} is correct, and send a corrected ${issue.doc} if needed?`,
      "",
      "Thank you,",
      `${ctx.sender}, Shipping, Koda`,
    ].join("\n"),
  };
};
