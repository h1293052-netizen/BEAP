import { clarificationDraft, type Issue } from "./clarification";

const qtyIssue: Issue = {
  id: "qty",
  doc: "PL-1024",
  field: "Quantity",
  observed: "118",
  expected: "120",
  effective: "120",
  reason: "Factory recount confirmed 120 loaded",
  excerpt: "Packed quantity: 118 tables",
  impact: "Loaded quantity does not match the existing order.",
};
const recipients = [
  { value: "Freight forwarder · ops@nordicfreight.demo", docs: ["BL-1024"] },
  { value: "Vietnam factory team · factory-vn@kodaflow.demo", docs: ["PL-1024", "DN-1024"] },
  { value: "Customer A · purchasing@customer-a.demo", docs: ["CI-1024"] },
];

it("addresses the factory team for PL-1024 and fills subject/body", () => {
  const d = clarificationDraft(qtyIssue, { orderRef: "SO-1024", customer: "Customer A", sender: "Grace", recipients });
  expect(d.to).toBe("Vietnam factory team · factory-vn@kodaflow.demo");
  expect(d.subject).toBe("SO-1024: please confirm quantity on PL-1024");
  expect(d.body).toContain("Value on PL-1024: 118");
  expect(d.body).toContain("Value on our order record: 120");
  expect(d.body.endsWith("Grace, Shipping, Koda")).toBe(true);
});
