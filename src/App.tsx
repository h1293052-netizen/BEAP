import { useEffect, useMemo, useRef, useState } from "react";

type View =
  | "dashboard"
  | "documents"
  | "upload"
  | "extraction"
  | "crosscheck"
  | "crosscheck-detail"
  | "approvals"
  | "approval-detail"
  | "notifications"
  | "audit"
  | "settings"
  | "stock"
  | "requirements"
  | "requirement-detail"
  | "shortages"
  | "priorities"
  | "purchases"
  | "purchase-detail"
  | "usage"
  | "wastage"
  | "wastage-review"
  | "requisitions"
  | "requisition-detail"
  | "readiness"
  | "report";
type Role = "Grace" | "Mr Lim" | "Minh" | "Mai" | "Lan";
type TextSize = "small" | "default" | "large" | "extra-large";
type Scenario =
  | "Baseline"
  | "Nothing uploaded"
  | "Unsupported file"
  | "Duplicate upload"
  | "File too big"
  | "Unreadable scan"
  | "Low confidence"
  | "Missing commercial invoice"
  | "Unmatched document set"
  | "Baseline • 20% approved"
  | "Missing document"
  | "No matching record"
  | "Unsupported file type"
  | "File over 10 MB"
  | "Scan too blurry to read"
  | "Same file uploaded twice"
  | "No documents yet for this shipment"
  | "No issues"
  | "Empty approval queue"
  | "Stale stock"
  | "Missing BOM"
  | "No shortages"
  | "No usage data"
  | "Insufficient capacity";
type Modal =
  | null
  | "demo"
  | "reset"
  | "stock"
  | "resolve"
  | "clarify"
  | "cancel"
  | "return-doc"
  | "usage"
  | "requisition"
  | "scan-slips"
  | "issue"
  | "supplier"
  | "return-purchase";
type Audit = {
  actor: string;
  role: string;
  feature: string;
  object: string;
  action: string;
  time: string;
  original?: string;
  effective?: string;
  reason?: string;
  view: View;
};
type Notice = {
  id: number;
  source: string;
  object: string;
  issue: string;
  time: string;
  read: boolean;
  view: View;
};
type ExtractionField = {
  key: string;
  label: string;
  sourceLabel: string;
  original: string;
  required?: boolean;
  present?: boolean;
  confidence?: "High" | "Review";
  reviewReason?: string;
};
type ExtractionDocument = {
  title: string;
  language: string;
  fields: ExtractionField[];
};
type ExtractionFieldState = {
  value: string;
  confirmed: boolean;
  original: string;
  modified?: boolean;
  reason?: string;
  actor?: string;
  time?: string;
};
type ResolutionRecord = {
  effective: string;
  reason: string;
  evidence: string;
  actor: string;
  time: string;
  accepted?: boolean;
};
type RequisitionRecord = {
  id: string;
  workOrder: string;
  material: string;
  quantity: number;
  purpose: string;
  status: "draft" | "submitted" | "approved" | "issued" | "returned";
  approvedQty?: number;
  issuedQty?: number;
  issueReason?: string;
};
type HandwrittenSlip = {
  id: string;
  workOrder: string;
  material: string;
  quantity: number | "";
  confidence: number;
  unreadable?: boolean;
};

const planningLeadTimes: Record<string, number> = {
  "MAT-OAK-PNL": 90,
  "MAT-STEEL-KIT": 7,
  "MAT-FABRIC": 150,
};
const planningOrderBy: Record<string, string> = {
  "MAT-OAK-PNL": "22 Aug 2026",
  "MAT-STEEL-KIT": "15 Nov 2026",
  "MAT-FABRIC": "27 Jun 2026",
};
const initialHandwrittenSlips: HandwrittenSlip[] = [
  {
    id: "SLIP-01",
    workOrder: "WO-26010",
    material: "MAT-OAK-PNL",
    quantity: 30,
    confidence: 96,
  },
  {
    id: "SLIP-02",
    workOrder: "WO-26015",
    material: "MAT-OAK-PNL",
    quantity: 20,
    confidence: 91,
  },
  {
    id: "SLIP-03",
    workOrder: "",
    material: "MAT-OAK-PNL",
    quantity: "",
    confidence: 18,
    unreadable: true,
  },
];

const roleInfo: Record<Role, string> = {
  Grace: "Shipping staff · document maker",
  "Mr Lim": "Shipping head · document checker",
  Minh: "Production planner",
  Mai: "Planning supervisor",
  Lan: "Warehouse staff",
};
const demoAccounts: Array<{ role: Role; email: string; label: string }> = [
  { role: "Grace", email: "grace@kodaflow.demo", label: "Shipping staff" },
  { role: "Mr Lim", email: "lim@kodaflow.demo", label: "Shipping head" },
  { role: "Minh", email: "minh@kodaflow.demo", label: "Production planner" },
  { role: "Mai", email: "mai@kodaflow.demo", label: "Planning supervisor" },
  { role: "Lan", email: "lan@kodaflow.demo", label: "Warehouse staff" },
];
const alwaysAvailableViews: View[] = ["dashboard", "notifications", "settings"];
const roleViews: Record<Role, View[]> = {
  Grace: [
    ...alwaysAvailableViews,
    "documents",
    "upload",
    "extraction",
    "crosscheck",
    "crosscheck-detail",
    "audit",
  ],
  "Mr Lim": [
    ...alwaysAvailableViews,
    "documents",
    "extraction",
    "crosscheck",
    "crosscheck-detail",
    "approvals",
    "approval-detail",
    "audit",
  ],
  Minh: [
    ...alwaysAvailableViews,
    "stock",
    "requirements",
    "requirement-detail",
    "shortages",
    "priorities",
    "purchases",
    "purchase-detail",
    "usage",
    "requisitions",
    "requisition-detail",
    "readiness",
  ],
  Mai: [
    ...alwaysAvailableViews,
    "stock",
    "requirements",
    "requirement-detail",
    "shortages",
    "priorities",
    "purchases",
    "purchase-detail",
    "usage",
    "wastage",
    "wastage-review",
    "requisitions",
    "requisition-detail",
    "readiness",
    "report",
    "audit",
  ],
  Lan: [...alwaysAvailableViews, "stock", "requisitions", "requisition-detail"],
};
const preferredRoleForView: Partial<Record<View, Role>> = {
  documents: "Grace",
  upload: "Grace",
  extraction: "Grace",
  crosscheck: "Grace",
  "crosscheck-detail": "Grace",
  approvals: "Mr Lim",
  "approval-detail": "Mr Lim",
  audit: "Mai",
  stock: "Lan",
  requirements: "Minh",
  "requirement-detail": "Minh",
  shortages: "Minh",
  priorities: "Minh",
  purchases: "Minh",
  "purchase-detail": "Minh",
  usage: "Minh",
  wastage: "Mai",
  "wastage-review": "Mai",
  requisitions: "Lan",
  "requisition-detail": "Lan",
  readiness: "Minh",
  report: "Mai",
};
const scenarios: Scenario[] = [
  "Baseline",
  "Nothing uploaded",
  "Unsupported file",
  "Duplicate upload",
  "File too big",
  "Unreadable scan",
  "Missing document",
  "Missing commercial invoice",
  "Low confidence",
  "Unmatched document set",
  "Baseline • 20% approved",
  "Stale stock",
  "Missing BOM",
  "No shortages",
  "No usage data",
  "Insufficient capacity",
  "Empty approval queue",
];
const textSizeOptions: Array<{ value: TextSize; label: string; percent: string; scale: number }> = [
  { value: "small", label: "Small", percent: "90%", scale: 0.9 },
  { value: "default", label: "Default", percent: "100%", scale: 1 },
  { value: "large", label: "Large", percent: "115%", scale: 1.15 },
  { value: "extra-large", label: "Extra large", percent: "130%", scale: 1.3 },
];
const documents = [
  {
    id: "CI-1024",
    type: "Commercial invoice",
    value: "Matches reference",
    meta: "4 fields checked",
  },
  {
    id: "PL-1024",
    type: "Packing list",
    value: "Quantity 118 → 120",
    meta: "60 cartons · cartons match",
  },
  {
    id: "BL-1024",
    type: "Bill of lading",
    value: "Gdansk → Gothenburg",
    meta: "Destination difference",
  },
  {
    id: "DN-1024",
    type: "Vietnamese delivery note",
    value: "DT-OAK-108 → DT-OAK-180",
    meta: "Original language",
  },
];
const detectedDocumentTypes = [
  "Commercial invoice",
  "Packing list",
  "Bill of lading",
  "Delivery note · Vietnamese",
];
const initialDocumentTypes: Record<string, string> = {
  "CI-1024": "Commercial invoice",
  "PL-1024": "Packing list",
  "BL-1024": "Bill of lading",
  "DN-1024": "Delivery note · Vietnamese",
};
const shipmentFileNames: Record<string, string> = {
  "CI-1024": "CI-1024.xlsx",
  "PL-1024": "PL-1024.pdf",
  "BL-1024": "BL-1024.jpg",
  "DN-1024": "DN-1024.pdf",
};
const documentSamples: Record<string, ExtractionDocument> = {
  "CI-1024": {
    title: "COMMERCIAL INVOICE",
    language: "English",
    fields: [
      {
        key: "documentNo",
        label: "Invoice number",
        sourceLabel: "Invoice no.",
        original: "CI-1024",
        required: true,
        confidence: "High",
      },
      {
        key: "orderRef",
        label: "Order reference",
        sourceLabel: "Order reference",
        original: "SO-1024",
        required: true,
        confidence: "High",
      },
      {
        key: "customer",
        label: "Customer",
        sourceLabel: "Customer",
        original: "Customer A",
        confidence: "High",
      },
      {
        key: "invoiceDate",
        label: "Invoice date",
        sourceLabel: "Invoice date",
        original: "18/11/2026",
        required: true,
        confidence: "Review",
        reviewReason: "Date format unclear (DD/MM or MM/DD)",
      },
      {
        key: "sku",
        label: "SKU",
        sourceLabel: "Product code",
        original: "DT-OAK-180",
        required: true,
        confidence: "High",
      },
      {
        key: "description",
        label: "Product description",
        sourceLabel: "Description",
        original: "Oak dining table 180 cm",
        confidence: "High",
      },
      {
        key: "quantity",
        label: "Quantity",
        sourceLabel: "Quantity",
        original: "120",
        required: true,
        confidence: "High",
      },
      { key: "unit", label: "Unit", sourceLabel: "Unit", original: "tables", confidence: "High" },
      {
        key: "destination",
        label: "Shipping destination",
        sourceLabel: "Ship to",
        original: "Gothenburg",
        required: true,
        confidence: "High",
      },
      {
        key: "unitPrice",
        label: "Unit price",
        sourceLabel: "Unit price",
        original: "450",
        confidence: "High",
      },
      {
        key: "currency",
        label: "Currency",
        sourceLabel: "Currency",
        original: "USD",
        confidence: "High",
      },
      {
        key: "amount",
        label: "Amount",
        sourceLabel: "Total amount",
        original: "54,000",
        confidence: "High",
      },
      { key: "cartons", label: "Cartons", sourceLabel: "Cartons", original: "N/A", present: false },
    ],
  },
  "PL-1024": {
    title: "PACKING LIST",
    language: "English",
    fields: [
      {
        key: "documentNo",
        label: "Packing list number",
        sourceLabel: "Packing list no.",
        original: "PL-1024",
        required: true,
        confidence: "High",
      },
      {
        key: "orderRef",
        label: "Order reference",
        sourceLabel: "Order reference",
        original: "SO-1024",
        required: true,
        confidence: "High",
      },
      {
        key: "sku",
        label: "SKU",
        sourceLabel: "Product code",
        original: "DT-OAK-180",
        required: true,
        confidence: "High",
      },
      {
        key: "description",
        label: "Product description",
        sourceLabel: "Description",
        original: "Oak dining table 180 cm",
        confidence: "High",
      },
      {
        key: "quantity",
        label: "Quantity",
        sourceLabel: "Packed quantity",
        original: "118",
        required: true,
        confidence: "High",
      },
      { key: "unit", label: "Unit", sourceLabel: "Unit", original: "tables", confidence: "High" },
      {
        key: "destination",
        label: "Shipping destination",
        sourceLabel: "Destination",
        original: "Gothenburg",
        required: true,
        confidence: "High",
      },
      {
        key: "cartons",
        label: "Cartons",
        sourceLabel: "Total cartons",
        original: "60",
        confidence: "High",
      },
      {
        key: "date",
        label: "Packing date",
        sourceLabel: "Packing date",
        original: "N/A",
        present: false,
      },
      { key: "amount", label: "Amount", sourceLabel: "Amount", original: "N/A", present: false },
    ],
  },
  "BL-1024": {
    title: "BILL OF LADING",
    language: "English",
    fields: [
      {
        key: "documentNo",
        label: "Bill of lading number",
        sourceLabel: "B/L no.",
        original: "BL-1024",
        required: true,
        confidence: "High",
      },
      {
        key: "orderRef",
        label: "Order reference",
        sourceLabel: "Order reference",
        original: "SO-1024",
        required: true,
        confidence: "High",
      },
      {
        key: "sku",
        label: "SKU",
        sourceLabel: "Product code",
        original: "DT-OAK-180",
        required: true,
        confidence: "High",
      },
      {
        key: "description",
        label: "Product description",
        sourceLabel: "Goods description",
        original: "Oak dining table 180 cm",
        confidence: "High",
      },
      {
        key: "quantity",
        label: "Quantity",
        sourceLabel: "Quantity",
        original: "120",
        required: true,
        confidence: "High",
      },
      { key: "unit", label: "Unit", sourceLabel: "Unit", original: "tables", confidence: "High" },
      {
        key: "destination",
        label: "Shipping destination",
        sourceLabel: "Port of discharge",
        original: "Gdansk",
        required: true,
        confidence: "High",
      },
      {
        key: "customer",
        label: "Consignee",
        sourceLabel: "Consignee",
        original: "Customer A",
        confidence: "High",
      },
      {
        key: "date",
        label: "Issue date",
        sourceLabel: "Issue date",
        original: "N/A",
        present: false,
      },
      { key: "cartons", label: "Cartons", sourceLabel: "Cartons", original: "N/A", present: false },
    ],
  },
  "DN-1024": {
    title: "PHIẾU GIAO HÀNG",
    language: "Vietnamese",
    fields: [
      {
        key: "documentNo",
        label: "Delivery note number",
        sourceLabel: "Số phiếu",
        original: "DN-1024",
        required: true,
        confidence: "Review",
        reviewReason: "Handwritten: could be 1 or 7",
      },
      {
        key: "orderRef",
        label: "Order reference",
        sourceLabel: "Đơn hàng",
        original: "SO-1024",
        required: true,
        confidence: "Review",
        reviewReason: "Handwritten reference",
      },
      {
        key: "customer",
        label: "Customer",
        sourceLabel: "Khách hàng",
        original: "Customer A",
        confidence: "Review",
        reviewReason: "Handwritten name",
      },
      {
        key: "deliveryDate",
        label: "Delivery note date",
        sourceLabel: "Ngày giao",
        original: "N/A",
        present: false,
      },
      {
        key: "sku",
        label: "SKU",
        sourceLabel: "Mã sản phẩm",
        original: "DT-OAK-108",
        required: true,
        confidence: "Review",
        reviewReason: "Handwritten: could be 1 or 7",
      },
      {
        key: "description",
        label: "Product description",
        sourceLabel: "Mô tả",
        original: "Bàn ăn gỗ sồi 180 cm",
        confidence: "Review",
        reviewReason: "Handwritten description",
      },
      {
        key: "quantity",
        label: "Quantity",
        sourceLabel: "Số lượng",
        original: "120",
        required: true,
        confidence: "Review",
        reviewReason: "Smudged scan",
      },
      {
        key: "unit",
        label: "Unit",
        sourceLabel: "Đơn vị",
        original: "bàn",
        confidence: "Review",
        reviewReason: "Handwritten unit",
      },
      {
        key: "destination",
        label: "Shipping destination",
        sourceLabel: "Nơi giao hàng",
        original: "Gothenburg",
        required: true,
        confidence: "Review",
        reviewReason: "Handwritten destination",
      },
      {
        key: "cartons",
        label: "Cartons",
        sourceLabel: "Số thùng",
        original: "N/A",
        present: false,
      },
      {
        key: "amount",
        label: "Amount",
        sourceLabel: "Thành tiền",
        original: "N/A",
        present: false,
      },
    ],
  },
};
const lowConfidenceFields: Record<string, string[]> = {
  "CI-1024": ["invoiceDate"],
  "PL-1024": ["quantity"],
  "BL-1024": ["destination"],
  "DN-1024": ["sku"],
};
const createInitialExtractionState = (_lowConfidence = false) =>
  Object.fromEntries(
    Object.entries(documentSamples).map(([documentId, document]) => [
      documentId,
      Object.fromEntries(
        document.fields.map((field) => [
          field.key,
          {
            value: field.original,
            original: field.original,
            confirmed: field.present === false,
          },
        ]),
      ),
    ]),
  ) as Record<string, Record<string, ExtractionFieldState>>;
const extractionDateLabels = new Set([
  "Invoice date",
  "Delivery note date",
  "Packing date",
  "Issue date",
]);
const isValidExtractionDate = (value: string) => {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return false;
  }
  const demoToday = new Date(Date.UTC(2026, 10, 18));
  const earliest = new Date(demoToday);
  earliest.setUTCFullYear(demoToday.getUTCFullYear() - 1);
  const latest = new Date(demoToday);
  latest.setUTCFullYear(demoToday.getUTCFullYear() + 1);
  return candidate >= earliest && candidate <= latest;
};
const issues = [
  {
    id: "qty",
    doc: "PL-1024",
    field: "Quantity",
    observed: "118",
    expected: "120",
    effective: "120",
    reason: "Factory recount confirmed 120 loaded",
    excerpt: "Packed quantity: 118 tables",
    impact: "Loaded quantity does not match the existing order.",
  },
  {
    id: "destination",
    doc: "BL-1024",
    field: "Destination",
    observed: "Gdansk",
    expected: "Gothenburg",
    effective: "Gothenburg",
    reason: "Corrected draft checked against order",
    excerpt: "Port of discharge: Gdansk",
    impact: "Incorrect destination could affect shipping paperwork.",
  },
  {
    id: "sku",
    doc: "DN-1024",
    field: "SKU",
    observed: "DT-OAK-108",
    expected: "DT-OAK-180",
    effective: "DT-OAK-180",
    reason: "Factory item-code confirmation",
    excerpt: "Mã sản phẩm: DT-OAK-108",
    impact: "Source item code differs from the ordered product.",
  },
];
const kodaProductCodes = ["DT-OAK-180", "CH-OAK-45", "BN-OAK-120"];
const fieldLabel = (field: string) => (field === "SKU" ? "SKU" : field.toLowerCase());
const nearMissKind = (field: string, observed: string, expected: string): "swap" | "one" | null => {
  if (field !== "SKU" || observed === expected || observed.length !== expected.length) return null;
  const diffs = [...observed]
    .map((char, index) => (char !== expected[index] ? index : -1))
    .filter((index) => index >= 0);
  if (
    diffs.length === 2 &&
    diffs[1] === diffs[0] + 1 &&
    observed[diffs[0]] === expected[diffs[1]] &&
    observed[diffs[1]] === expected[diffs[0]]
  )
    return "swap";
  if (diffs.length === 1) return "one";
  return null;
};
const clarificationRecipients = [
  { value: "Freight forwarder · ops@nordicfreight.demo", docs: ["BL-1024"] },
  { value: "Vietnam factory team · factory-vn@kodaflow.demo", docs: ["PL-1024", "DN-1024"] },
  { value: "Customer A · purchasing@customer-a.demo", docs: ["CI-1024"] },
];
const clarificationDraft = (issue: (typeof issues)[number]) => {
  const field = fieldLabel(issue.field);
  return {
    to:
      clarificationRecipients.find((recipient) => recipient.docs.includes(issue.doc))?.value ||
      clarificationRecipients[1].value,
    subject: `SO-1024: please confirm ${field} on ${issue.doc}`,
    body: [
      "Hello,",
      "",
      "We are checking the shipping documents for order SO-1024 (Customer A).",
      "",
      `Document: ${issue.doc}`,
      `Field: ${issue.field}`,
      `Value on ${issue.doc}: ${issue.observed}`,
      `Value on our order record: ${issue.expected}`,
      "",
      `Could you please confirm which ${field} is correct, and send a corrected ${issue.doc} if needed?`,
      "",
      "Thank you,",
      "Grace, Shipping, Koda",
    ].join("\n"),
  };
};
const DEMO_DATE = new Date(Date.UTC(2026, 10, 18, 4, 0, 0));
const demoDateLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Singapore",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(DEMO_DATE);
const demoDataDateLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Singapore",
  day: "numeric",
  month: "short",
  year: "numeric",
}).format(DEMO_DATE);
const auditTimeValue = (value: string) => {
  const match = value.match(/18 Nov 2026 · (\d{2}):(\d{2}) SGT/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
};
const initialNotices: Notice[] = [
  {
    id: 1,
    source: "AI Document Checking",
    object: "CI-1024",
    issue: "Invoice date needs extraction verification",
    time: "18 Nov 2026 · 09:12 SGT",
    read: false,
    view: "extraction",
  },
  {
    id: 3,
    source: "Material Planning",
    object: "SO-26041",
    issue: "98 panel shortage by 20 Nov",
    time: "18 Nov 2026 · 08:50 SGT",
    read: false,
    view: "requirement-detail",
  },
  {
    id: 4,
    source: "Material Planning",
    object: "MR-26010",
    issue: "Draft material requisition is ready",
    time: "18 Nov 2026 · 08:30 SGT",
    read: true,
    view: "requisition-detail",
  },
];
const initialAudit: Audit[] = [
  {
    actor: "Grace",
    role: roleInfo.Grace,
    feature: "AI Document Checking",
    object: "SO-1024",
    action: "Documents added to review",
    time: "18 Nov 2026 · 09:10 SGT",
    effective: "4 source documents",
    reason: "Shipment document review",
    view: "documents",
  },
  {
    actor: "Minh",
    role: roleInfo.Minh,
    feature: "Material Planning",
    object: "SO-26041",
    action: "Requirement reviewed",
    time: "18 Nov 2026 · 08:50 SGT",
    effective: "178 panels · gap 98",
    reason: "Approved wastage rate v1 · 10%",
    view: "requirement-detail",
  },
];
const initialRequisitions: RequisitionRecord[] = [
  {
    id: "MR-26010",
    workOrder: "WO-26010",
    material: "MAT-OAK-PNL",
    quantity: 50,
    purpose: "WO-26010 production issue",
    status: "draft",
  },
];

const Icon = ({ name, size = 18 }: { name: string; size?: number }) => {
  const paths: Record<string, string> = {
    home: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
    doc: "M6 2h8l4 4v16H6z M14 2v5h5 M9 12h6 M9 16h6",
    check: "m4 12 5 5L20 6",
    box: "M4 7 12 3l8 4-8 4z M4 7v10l8 4 8-4V7 M12 11v10",
    chart: "M4 20V10 M10 20V4 M16 20v-7 M22 20H2",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
    log: "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5",
    gear: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M4.9 4.9 7 7 M17 17l2.1 2.1 M2 12h3 M19 12h3 M4.9 19.1 7 17 M17 7l2.1-2.1",
    search: "m21 21-4.3-4.3 M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4",
    chevron: "m9 18 6-6-6-6",
    arrow: "m9 18 6-6-6-6",
    plus: "M12 5v14 M5 12h14",
    close: "M6 6l12 12M18 6 6 18",
    alert: "M12 3 2 21h20z M12 9v5 M12 18h.01",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 22a8 8 0 0 1 16 0",
    filter: "M4 5h16l-6 7v6l-4 2v-8z",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2",
    download: "M12 3v12m0 0 5-5m-5 5-5-5 M5 21h14",
    upload: "M12 16V4m0 0 5 5m-5-5L7 9 M4 20h16",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12m10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
    lock: "M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.doc} />
    </svg>
  );
};
const Badge = ({ tone = "neutral", children }: { tone?: string; children: React.ReactNode }) => (
  <span className={`badge ${tone}`}>
    <span className="badge-dot" />
    {children}
  </span>
);
const Button = ({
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
const Card = ({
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
const Empty = ({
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
const Field = ({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

const en: Record<string, string> = {
  Dashboard: "Dashboard",
  "Shipments & Documents": "Shipments & Documents",
  "Cross-check": "Cross-check",
  Approvals: "Approvals",
  Stock: "Stock",
  "Material requirements": "Material requirements",
  Shortages: "Shortages",
  "Production priorities": "Production priorities",
  "Purchase suggestions": "Purchase suggestions",
  "Production usage": "Production usage",
  "Wastage rates": "Wastage rates",
  "Material requisitions": "Material requisitions",
  "Production readiness": "Production readiness",
  "Wastage report": "Wastage report",
  Notifications: "Notifications",
  "Audit Logs": "Audit Logs",
  Settings: "Settings",
};
const vi: Record<string, string> = {
  Dashboard: "Tổng quan",
  "Shipments & Documents": "Lô hàng & chứng từ",
  "Cross-check": "Đối chiếu",
  Approvals: "Phê duyệt",
  Stock: "Tồn kho",
  "Material requirements": "Nhu cầu vật liệu",
  Shortages: "Thiếu hụt",
  "Production priorities": "Ưu tiên sản xuất",
  "Purchase suggestions": "Đề xuất mua hàng",
  "Production usage": "Sử dụng sản xuất",
  "Wastage rates": "Tỷ lệ hao hụt",
  "Material requisitions": "Yêu cầu vật liệu",
  "Production readiness": "Sẵn sàng sản xuất",
  "Wastage report": "Báo cáo hao hụt",
  Notifications: "Thông báo",
  "Audit Logs": "Nhật ký kiểm tra",
  Settings: "Cài đặt",
  "AI Document Checking": "Kiểm tra chứng từ bằng AI",
  "Material Planning": "Lập kế hoạch vật liệu",
  "Stock & planning": "Tồn kho & kế hoạch",
  "Usage & readiness": "Sử dụng & sẵn sàng",
};
const viInterface: Record<string, string> = {
  "Operations workspace": "Không gian vận hành",
  "Sample data": "Dữ liệu mẫu",
  "Shipping staff": "Nhân viên vận chuyển",
  "Shipping head": "Trưởng bộ phận vận chuyển",
  "Production planner": "Nhân viên kế hoạch sản xuất",
  "Planning supervisor": "Giám sát kế hoạch",
  "Warehouse staff": "Nhân viên kho",
  "Sign in": "Đăng nhập",
  "Work email": "Email công việc",
  Password: "Mật khẩu",
  Show: "Hiện",
  Hide: "Ẩn",
  "Demo accounts": "Tài khoản demo",
  "Enter your work email.": "Nhập email công việc của bạn.",
  "Enter a valid email.": "Nhập email hợp lệ.",
  "Enter your password.": "Nhập mật khẩu của bạn.",
  "Email or password is incorrect.": "Email hoặc mật khẩu không đúng.",
  "Sign out": "Đăng xuất",
  "Signed in": "Đã đăng nhập",
  "Signed out": "Đã đăng xuất",
  Authentication: "Xác thực",
  "You don't have access to this page": "Bạn không có quyền truy cập trang này",
  "Back to dashboard": "Quay lại Tổng quan",
  "Unmatched document set": "Bộ chứng từ chưa khớp",
  "Missing commercial invoice": "Thiếu hóa đơn thương mại",
  "Not received": "Chưa nhận",
  "Add missing document": "Thêm chứng từ còn thiếu",
  "Add invoice": "Thêm hóa đơn",
  "No matching order": "Không có đơn hàng khớp",
  "Order not found": "Không tìm thấy đơn hàng",
  "Back to cross-check": "Quay lại Đối chiếu",
  "Demo • Sample data": "Demo • Dữ liệu mẫu",
  "Main feature 1": "Tính năng chính 1",
  "Main feature 2": "Tính năng chính 2",
  "Demo controls": "Điều khiển demo",
  "Document review": "Rà soát chứng từ",
  "Approval queue": "Hàng đợi phê duyệt",
  "Oak panel shortage": "Thiếu tấm gỗ sồi",
  "Stock freshness": "Độ mới dữ liệu kho",
  "Planning priorities": "Ưu tiên kế hoạch",
  "Recent activity": "Hoạt động gần đây",
  "Reviewable rules, not a guaranteed schedule":
    "Các quy tắc có thể rà soát, không phải lịch trình được đảm bảo",
  "Across both main features": "Trên cả hai tính năng chính",
  "open differences": "khác biệt chưa xử lý",
  panels: "tấm",
  materials: "vật liệu",
  "h saved": "giờ tiết kiệm",
  Available: "Khả dụng",
  Need: "Nhu cầu",
  "awaiting shipping review": "đang chờ rà soát vận chuyển",
  "Prepared by Grace": "Do Grace chuẩn bị",
  "Independent check by Mr Lim": "Mr Lim kiểm tra độc lập",
  "needed by 20 Nov": "cần trước ngày 20 tháng 11",
  "tracked in their own units": "được theo dõi theo đơn vị riêng",
  "High material risk": "Rủi ro vật liệu cao",
  "Materials ready": "Vật liệu đã sẵn sàng",
  "Depends on incoming": "Phụ thuộc hàng sắp về",
  "Documents added to review": "Đã thêm chứng từ để rà soát",
  "Cross-check completed": "Đã hoàn tất đối chiếu",
  "Requirement reviewed": "Đã rà soát nhu cầu",
  "View all": "Xem tất cả",
  "Audit log": "Nhật ký kiểm tra",
  "Open cross-check": "Mở đối chiếu",
  "View approvals": "Xem phê duyệt",
  "View requirement": "Xem nhu cầu",
  "Open stock": "Mở tồn kho",
  "Add documents": "Thêm chứng từ",
  "Shipment / order": "Lô hàng / đơn hàng",
  Customer: "Khách hàng",
  Documents: "Chứng từ",
  "Review progress": "Tiến độ rà soát",
  Status: "Trạng thái",
  "Under review": "Đang rà soát",
  "Ready to cross-check": "Sẵn sàng đối chiếu",
  "Pending approval": "Chờ phê duyệt",
  Approved: "Đã phê duyệt",
  "No shipment records match": "Không có hồ sơ lô hàng phù hợp",
  "Clear filters": "Xóa bộ lọc",
  "SO-1024 document set": "Bộ chứng từ SO-1024",
  "Existing order record is the reference, not an upload.":
    "Bản ghi đơn hàng hiện có là dữ liệu tham chiếu, không phải tệp tải lên.",
  "Documents received": "Đã nhận chứng từ",
  "Extraction review": "Rà soát trích xuất",
  "Cross-check": "Đối chiếu",
  "Independent approval": "Phê duyệt độc lập",
  "Back to shipment": "Quay lại lô hàng",
  "Extracted fields": "Các trường đã trích xuất",
  "Not applicable": "Không áp dụng",
  Confirmed: "Đã xác nhận",
  "Needs check": "Cần kiểm tra",
  Corrected: "Đã sửa",
  "Verify extraction": "Xác minh trích xuất",
  "Review selected field": "Rà soát trường đã chọn",
  "View source": "Xem nguồn",
  "Confirm from original": "Xác nhận từ bản gốc",
  "Extracted value": "Giá trị trích xuất",
  "Modification reason": "Lý do chỉnh sửa",
  "Save extraction correction": "Lưu chỉnh sửa trích xuất",
  "Shipment handoff blocked": "Bàn giao lô hàng đang bị chặn",
  "Confirm and send to cross-check": "Xác nhận và gửi sang đối chiếu",
  "No matching order record": "Không có bản ghi đơn hàng khớp",
  "Ready to submit": "Sẵn sàng gửi",
  Unmatched: "Chưa khớp",
  "No cross-check records match": "Không có bản ghi đối chiếu phù hợp",
  Reference: "Tham chiếu",
  "Documents checked": "Chứng từ đã kiểm tra",
  Differences: "Khác biệt",
  Resolved: "Đã xử lý",
  Unresolved: "Chưa xử lý",
  "Field comparison": "So sánh trường",
  Field: "Trường",
  "Order reference": "Tham chiếu đơn hàng",
  "View issue": "Xem vấn đề",
  "Pending clarification": "Chờ làm rõ",
  Match: "Khớp",
  "Submit for approval": "Gửi phê duyệt",
  "View history": "Xem lịch sử",
  "Resolve source difference": "Xử lý khác biệt nguồn",
  "Order reference value": "Giá trị tham chiếu đơn hàng",
  "Observed in source": "Quan sát trong nguồn",
  "View original": "Xem bản gốc",
  "Xem bản gốc": "Xem bản gốc",
  "Suggested value": "Giá trị đề xuất",
  "Use suggestion": "Dùng đề xuất",
  "Verified effective value (required)": "Giá trị hiệu lực đã xác minh (bắt buộc)",
  "Resolution reason (required)": "Lý do xử lý (bắt buộc)",
  "Human verification note (required)": "Ghi chú xác minh thủ công (bắt buộc)",
  "Original preserved": "Đã giữ nguyên giá trị gốc",
  "Request clarification instead": "Yêu cầu làm rõ",
  "Back to issue": "Quay lại vấn đề",
  Cancel: "Hủy",
  "Save verified resolution": "Lưu xử lý đã xác minh",
  "All materials": "Tất cả vật liệu",
  Shortage: "Thiếu hụt",
  "No shortage": "Không thiếu",
  "Stale data": "Dữ liệu cũ",
  Material: "Vật liệu",
  "On hand": "Hiện có",
  Reserved: "Đã giữ chỗ",
  "Unreserved available": "Khả dụng chưa giữ chỗ",
  Incoming: "Sắp về",
  Freshness: "Độ mới",
  "No materials match these filters": "Không có vật liệu phù hợp bộ lọc",
  "stock detail": "chi tiết tồn kho",
  "Last movement": "Biến động gần nhất",
  Unreserved: "Chưa giữ chỗ",
  "View-only sample balance": "Số dư mẫu chỉ xem",
  Order: "Đơn hàng",
  Demand: "Nhu cầu",
  "Need date": "Ngày cần",
  "Gross material need": "Tổng nhu cầu vật liệu",
  "Supply by date": "Nguồn cung đến hạn",
  Covered: "Đủ",
  "Incoming dependency": "Phụ thuộc hàng sắp về",
  "Missing BOM": "Thiếu BOM",
  "No material requirements match": "Không có nhu cầu vật liệu phù hợp",
  "Back to requirements": "Quay lại nhu cầu",
  "Back to priorities": "Quay lại ưu tiên",
  "Confirmed demand": "Nhu cầu đã xác nhận",
  "Net BOM requirement": "Nhu cầu BOM ròng",
  "Gross requirement": "Tổng nhu cầu",
  "Current gap": "Khoảng thiếu hiện tại",
  "Requirement calculation": "Tính toán nhu cầu",
  "Order quantity": "Số lượng đơn hàng",
  "BOM usage": "Định mức BOM",
  "Gross material needed": "Tổng vật liệu cần",
  "Confirmed incoming": "Hàng về đã xác nhận",
  "Usable supply by date": "Nguồn cung dùng được đến hạn",
  "How priority is determined": "Cách xác định ưu tiên",
  "Material need date": "Ngày cần vật liệu",
  Reason: "Lý do",
  Proposal: "Đề xuất",
  Quantity: "Số lượng",
  "Suggested order-by": "Ngày nên đặt",
  Draft: "Bản nháp",
  "Awaiting supplier confirmation": "Chờ nhà cung cấp xác nhận",
  "Supplier confirmed": "Nhà cung cấp đã xác nhận",
  Returned: "Đã trả lại",
  "No purchase proposals match": "Không có đề xuất mua hàng phù hợp",
  "Back to suggestions": "Quay lại đề xuất",
  "Proposal summary": "Tóm tắt đề xuất",
  "Proposal actions": "Thao tác đề xuất",
  "Material request": "Yêu cầu vật liệu",
  Request: "Yêu cầu",
  "Work order": "Lệnh sản xuất",
  Requested: "Đã yêu cầu",
  Issued: "Đã xuất",
  Submitted: "Đã gửi",
  "No material requisitions match": "Không có yêu cầu vật liệu phù hợp",
  "New request": "Yêu cầu mới",
  "Back to requests": "Quay lại yêu cầu",
  "Request workflow": "Quy trình yêu cầu",
  "What-if proposal": "Phương án giả định",
  "Desired quantity": "Số lượng mong muốn",
  "Try a scenario:": "Thử kịch bản:",
  "Estimated from leftover stock": "Ước tính từ tồn kho còn lại",
  "Priority weights": "Trọng số ưu tiên",
  "Customer importance": "Mức độ quan trọng của khách hàng",
  "Penalty risk": "Rủi ro phạt",
  "Due date": "Ngày đến hạn",
  "Weights must add up to 100%.": "Tổng trọng số phải bằng 100%.",
  "Reason for changing weights (required)": "Lý do thay đổi trọng số (bắt buộc)",
  "Save weights": "Lưu trọng số",
  "Penalty flag": "Cờ phạt",
  Score: "Điểm",
  Yes: "Có",
  No: "Không",
  "Current approved rate": "Tỷ lệ hiện được phê duyệt",
  "Suggested rate": "Tỷ lệ đề xuất",
  "Net BOM": "BOM ròng",
  "Loss allowance": "Mức hao hụt dự phòng",
  "Gross need": "Tổng nhu cầu",
  Gap: "Khoảng thiếu",
  "Gross input needed": "Tổng đầu vào cần thiết",
  "Current planning parameter": "Tham số kế hoạch hiện tại",
  "Calculated suggestion": "Đề xuất được tính toán",
  "Back to rates": "Quay lại các tỷ lệ",
  "Material / batch scope": "Vật liệu / phạm vi lô",
  "Approved parameter": "Tham số đã phê duyệt",
  "Evidence records": "Bản ghi bằng chứng",
  "No usage data for this material": "Không có dữ liệu sử dụng cho vật liệu này",
  "The material selector remains available so another eligible scope can be reviewed.":
    "Bộ chọn vật liệu vẫn khả dụng để có thể rà soát một phạm vi đủ điều kiện khác.",
  "Evidence calculation": "Tính toán bằng chứng",
  "Total input": "Tổng đầu vào",
  "Net in products": "Lượng ròng trong sản phẩm",
  "Input-loss rate": "Tỷ lệ hao hụt đầu vào",
  "No calculation without usage evidence": "Không tính toán khi chưa có bằng chứng sử dụng",
  "Definition and assumptions": "Định nghĩa và giả định",
  "Supervisor review": "Rà soát của giám sát",
  "Manual proposed rate (%)": "Tỷ lệ đề xuất thủ công (%)",
  "Enter a percentage from 0 to below 100 with no more than two decimal places.":
    "Nhập tỷ lệ phần trăm từ 0 đến dưới 100 với tối đa hai chữ số thập phân.",
  "Calculated suggestion:": "Đề xuất được tính:",
  "Manual draft:": "Bản nháp thủ công:",
  "No data": "Không có dữ liệu",
  Invalid: "Không hợp lệ",
  "Save manual draft": "Lưu bản nháp thủ công",
  "Reason for decision": "Lý do quyết định",
  "Reject suggestion": "Từ chối đề xuất",
  "View wastage evidence": "Xem bằng chứng hao hụt",
  "Supply by need date": "Nguồn cung đến ngày cần",
  "Reserved for other work": "Đã giữ cho công việc khác",
  "Supplier-confirmed by 20 Nov": "Nhà cung cấp xác nhận trước 20 tháng 11",
  "Usable supply": "Nguồn cung sử dụng được",
  "Material requirement covered": "Nhu cầu vật liệu đã được đáp ứng",
  "Recalculate planning": "Tính toán lại kế hoạch",
  "Approved parameter changed — recalculate": "Tham số đã duyệt thay đổi — cần tính lại",
  "Nonrecoverable loss is a fraction of input, not a markup.":
    "Hao hụt không thể thu hồi là một phần của đầu vào, không phải khoản cộng thêm.",
  "Scan handwritten slips": "Quét phiếu viết tay",
  "AI-read fields require review": "Các trường AI đọc cần được rà soát",
  "Sample slip 1": "Phiếu mẫu 1",
  "Sample slip 2": "Phiếu mẫu 2",
  "Sample slip 3": "Phiếu mẫu 3",
  "Slip unreadable. Retake the photo or type it in.":
    "Không đọc được phiếu. Hãy chụp lại ảnh hoặc nhập thủ công.",
  "Type it in": "Nhập thủ công",
  "Combined request": "Yêu cầu gộp",
  "Create combined request": "Tạo yêu cầu gộp",
  "Effect on shortages": "Ảnh hưởng đến thiếu hụt",
  "No leftover stock: SO-26041 already needs all available panels.":
    "Không còn tồn kho: SO-26041 đã cần toàn bộ số tấm hiện có.",
  "Can't order more than the orders need (98 panels).":
    "Không thể đặt nhiều hơn nhu cầu của các đơn hàng (98 tấm).",
  "Enter at least 1 panel.": "Nhập ít nhất 1 tấm.",
  "Gap after proposal": "Khoảng thiếu sau đề xuất",
  "Send for manager review": "Gửi quản lý rà soát",
  "Preview result": "Kết quả xem trước",
  "Ready for manager review": "Sẵn sàng để quản lý rà soát",
  "Not ready": "Chưa sẵn sàng",
  "Invalid quantity": "Số lượng không hợp lệ",
  Materials: "Vật liệu",
  Capacity: "Công suất",
  "Minimum quantity": "Số lượng tối thiểu",
  "Input freshness": "Độ mới dữ liệu đầu vào",
  "Mark all read": "Đánh dấu tất cả đã đọc",
  All: "Tất cả",
  Unread: "Chưa đọc",
  "All features": "Tất cả tính năng",
  "AI Document Checking": "Kiểm tra chứng từ bằng AI",
  "Material Planning": "Lập kế hoạch vật liệu",
  Time: "Thời gian",
  "Actor / role": "Người thực hiện / vai trò",
  "Source feature": "Tính năng nguồn",
  Object: "Đối tượng",
  Action: "Thao tác",
  "Original → effective": "Gốc → hiệu lực",
  "Workspace language": "Ngôn ngữ không gian làm việc",
  Display: "Hiển thị",
  "Text size": "Cỡ chữ",
  Small: "Nhỏ",
  Default: "Mặc định",
  Large: "Lớn",
  "Extra large": "Rất lớn",
  "Choose a comfortable text size for the entire workspace.":
    "Chọn cỡ chữ thoải mái cho toàn bộ không gian làm việc.",
  "Choose your workspace language, appearance and alerts.":
    "Chọn ngôn ngữ, giao diện và thông báo cho không gian làm việc.",
  "Updates navigation, shared controls and active view labels. Original document content remains unchanged.":
    "Cập nhật điều hướng, các điều khiển dùng chung và nhãn của màn hình hiện tại. Nội dung chứng từ gốc không thay đổi.",
  "Default workspace language": "Ngôn ngữ mặc định của không gian làm việc",
  "Theme applies to the entire KodaFlow workspace.":
    "Giao diện áp dụng cho toàn bộ không gian KodaFlow.",
  "Warm off-white workspace": "Không gian màu trắng ngà ấm",
  "Lower-light workspace": "Không gian ánh sáng dịu",
  "Essential warnings remain visible in business screens.":
    "Các cảnh báo thiết yếu vẫn hiển thị trên màn hình nghiệp vụ.",
  "Approvals, returns and workflow changes": "Phê duyệt, trả lại và thay đổi quy trình",
  "Shortages, stock counts and parameter changes": "Thiếu hụt, kiểm kê kho và thay đổi tham số",
  Preview: "Xem trước",
  Appearance: "Giao diện",
  "In-app notifications": "Thông báo trong ứng dụng",
  Light: "Sáng",
  Dark: "Tối",
  "Activity updates": "Cập nhật hoạt động",
  "Planning updates": "Cập nhật kế hoạch",
  "Save settings": "Lưu cài đặt",
  "Record sample usage": "Ghi nhận sử dụng mẫu",
  "Save usage record": "Lưu bản ghi sử dụng",
  "Actual input": "Đầu vào thực tế",
  "Net used in product": "Lượng ròng vào sản phẩm",
  "Nonrecoverable loss": "Hao hụt không thể thu hồi",
  Date: "Ngày",
  "Work record": "Bản ghi công việc",
  "Planned net": "Lượng ròng kế hoạch",
  Loss: "Hao hụt",
  "Source note": "Ghi chú nguồn",
  "Net in product": "Lượng ròng trong sản phẩm",
  "Simple sample-based calculation": "Tính toán đơn giản dựa trên mẫu",
  "Production close-out sample": "Mẫu chốt sản xuất",
  "No recoverable returns": "Không có lượng thu hồi",
  "Loss = input − net. No recoverable returns in this sample.":
    "Hao hụt = đầu vào − lượng ròng. Mẫu này không có lượng thu hồi.",
  "Original source": "Nguồn gốc",
  "· Original source": "· Nguồn gốc",
  "Invoice no.": "Số hóa đơn",
  "Product code": "Mã sản phẩm",
  Description: "Mô tả",
  "Ship to": "Giao đến",
  "Total amount": "Tổng tiền",
  "Packing list no.": "Số phiếu đóng gói",
  "Packed quantity": "Số lượng đóng gói",
  Destination: "Điểm đến",
  "Total cartons": "Tổng số thùng",
  "B/L no.": "Số vận đơn",
  "Goods description": "Mô tả hàng hóa",
  "Port of discharge": "Cảng dỡ hàng",
  "English explanation": "Giải thích tiếng Anh",
  Required: "Bắt buộc",
  "High confidence": "Độ tin cậy cao",
  "This document has no pending extraction checks":
    "Chứng từ này không còn mục trích xuất chờ kiểm tra",
  "Required source data is missing": "Thiếu dữ liệu nguồn bắt buộc",
  "Review differences": "Rà soát khác biệt",
  "All resolved": "Đã xử lý tất cả",
  "Ready for independent approval": "Sẵn sàng phê duyệt độc lập",
  "Approval detail": "Chi tiết phê duyệt",
  "Review summary": "Tóm tắt rà soát",
  Decision: "Quyết định",
  "Approve document set": "Phê duyệt bộ chứng từ",
  "Return for review": "Trả lại để rà soát",
  "Record history": "Lịch sử bản ghi",
  "Search material or description...": "Tìm vật liệu hoặc mô tả...",
  "Search order, product or material...": "Tìm đơn hàng, sản phẩm hoặc vật liệu...",
  "Search proposal, material or order...": "Tìm đề xuất, vật liệu hoặc đơn hàng...",
  "Search requisition or work order...": "Tìm yêu cầu hoặc lệnh sản xuất...",
  "Search actor, object or action...": "Tìm người thực hiện, đối tượng hoặc thao tác...",
  "Search shipment, customer or document...": "Tìm lô hàng, khách hàng hoặc chứng từ...",
  "Search order or customer...": "Tìm đơn hàng hoặc khách hàng...",
  "Search updates...": "Tìm cập nhật...",
  "Production usage": "Sử dụng sản xuất",
  "Wastage rates": "Tỷ lệ hao hụt",
  "Wastage review": "Rà soát hao hụt",
  "MAT-OAK-PNL · Suggested input-loss rate v2": "MAT-OAK-PNL · Tỷ lệ hao hụt đầu vào đề xuất v2",
  "Material requisition": "Yêu cầu vật liệu",
  "Purchase proposal": "Đề xuất mua hàng",
  "Requirement detail": "Chi tiết nhu cầu",
  "SO-26041 · 40 oak tables · Material needed 20 Nov 2026":
    "SO-26041 · 40 bàn gỗ sồi · Cần vật liệu ngày 20 tháng 11 năm 2026",
  "SO-26042 · 20 chairs · Material needed 22 Nov 2026":
    "SO-26042 · 20 ghế · Cần vật liệu ngày 22 tháng 11 năm 2026",
  "SO-26043 · 10 cushions · Material needed 24 Nov 2026":
    "SO-26043 · 10 đệm · Cần vật liệu ngày 24 tháng 11 năm 2026",
  tables: "bàn",
  "20 chairs": "20 ghế",
  "10 cushions": "10 đệm",
  "4 MAT-OAK-PNL panels per table": "4 tấm MAT-OAK-PNL mỗi bàn",
  "40 × 4 panels": "40 × 4 tấm",
  "1 kit per chair": "1 bộ mỗi ghế",
  "5 m per cushion": "5 m mỗi đệm",
  "Confirmed production demand": "Nhu cầu sản xuất đã xác nhận",
  "Approved rate": "Tỷ lệ đã phê duyệt",
  "30 panels arriving 25 Nov are excluded": "Không tính 30 tấm về ngày 25 tháng 11",
  "The confirmed date is after the 20 Nov material need date.":
    "Ngày đã xác nhận muộn hơn ngày cần vật liệu 20 tháng 11.",
  "Review purchase proposal": "Rà soát đề xuất mua hàng",
  "BOM unavailable": "Không có BOM",
  "A reliable requirement and purchase recommendation cannot be approved until the BOM is restored.":
    "Không thể phê duyệt nhu cầu và khuyến nghị mua hàng đáng tin cậy cho đến khi BOM được khôi phục.",
  "Restore baseline BOM": "Khôi phục BOM cơ sở",
  "Depends on the 20 m delivery on 21 Nov": "Phụ thuộc vào 20 m giao ngày 21 tháng 11",
  "The delivery is before the 24 Nov material need date.":
    "Hàng được giao trước ngày cần vật liệu 24 tháng 11.",
  "Cross-check results": "Kết quả đối chiếu",
  "Add shipment documents": "Thêm chứng từ lô hàng",
  "Add the shipment's documents to SO-1024. KodaFlow detects each type and files it automatically.":
    "Thêm chứng từ của lô hàng vào SO-1024. KodaFlow tự động nhận diện từng loại và lưu chứng từ.",
  "Review source documents for existing shipment records.":
    "Rà soát chứng từ nguồn cho các hồ sơ lô hàng hiện có.",
  "Add synthetic samples to the existing SO-1024 review.":
    "Thêm tệp mẫu vào phiên rà soát SO-1024 hiện có.",
  "Verify extracted fields against each original source.":
    "Xác minh các trường đã trích xuất với từng nguồn gốc.",
  "Extraction confirmed": "Đã xác nhận trích xuất",
  "1 field to verify": "1 trường cần xác minh",
  "Fields to verify": "Các trường cần xác minh",
  "Uncertain fields need verification": "Các trường chưa chắc chắn cần xác minh",
  "4 source documents": "4 chứng từ nguồn",
  "Commercial invoice": "Hóa đơn thương mại",
  "Packing list": "Phiếu đóng gói",
  "Bill of lading": "Vận đơn",
  "Vietnamese delivery note": "Phiếu giao hàng tiếng Việt",
  "Delivery note · Vietnamese": "Phiếu giao hàng · Tiếng Việt",
  Extracted: "Đã trích xuất",
  Review: "Rà soát",
  Missing: "Thiếu",
  "Four source files available": "Có sẵn bốn tệp nguồn",
  "Missing BL-1024": "Thiếu BL-1024",
  "Required fields confirmed": "Đã xác nhận các trường bắt buộc",
  "Invoice date needs verification": "Ngày hóa đơn cần xác minh",
  "Compare sources with SO-1024": "So sánh các nguồn với SO-1024",
  "Shipping head decision": "Quyết định của trưởng bộ phận vận chuyển",
  "Sample files": "Tệp mẫu",
  "Phone photo": "Ảnh chụp điện thoại",
  "Choose shipment samples": "Chọn tệp mẫu lô hàng",
  "PDF, XLSX, JPG or PNG · up to 10 MB each": "PDF, XLSX, JPG hoặc PNG · tối đa 10 MB mỗi tệp",
  "Choose samples": "Chọn tệp mẫu",
  "Browse local files": "Duyệt tệp trên máy",
  Selected: "Đã chọn",
  Processing: "Đang xử lý",
  Read: "Đã đọc",
  "What happens next": "Các bước tiếp theo",
  "Read fields from each source": "Đọc các trường từ từng nguồn",
  "Verify uncertain extraction": "Xác minh nội dung trích xuất chưa chắc chắn",
  "Compare with existing SO-1024": "So sánh với SO-1024 hiện có",
  "Simulated processing": "Xử lý mô phỏng",
  "No files leave this prototype. Nothing is sent to an ERP or mailbox.":
    "Không có tệp nào rời khỏi bản mẫu này. Không có dữ liệu nào được gửi đến ERP hoặc hộp thư.",
  "Read documents": "Đọc chứng từ",
  "Reading documents…": "Đang đọc chứng từ…",
  "Detecting type": "Đang nhận diện loại",
  "Extracting fields": "Đang trích xuất trường",
  "Translating Vietnamese": "Đang dịch tiếng Việt",
  "Finishing extraction": "Đang hoàn tất trích xuất",
  "Bill of lading missing. You can still read the other documents.":
    "Thiếu vận đơn. Bạn vẫn có thể đọc các chứng từ khác.",
  "No documents added yet. Add the commercial invoice, packing list, bill of lading and delivery note.":
    "Chưa thêm chứng từ nào. Hãy thêm hóa đơn thương mại, phiếu đóng gói, vận đơn và phiếu giao hàng.",
  "Add at least one document to read.": "Thêm ít nhất một chứng từ để đọc.",
  "Commercial invoice missing. KodaFlow needs the invoice to check this shipment.":
    "Thiếu hóa đơn thương mại. KodaFlow cần hóa đơn để kiểm tra lô hàng này.",
  "Add the commercial invoice before sending SO-1024 to cross-check.":
    "Thêm hóa đơn thương mại trước khi gửi SO-1024 sang đối chiếu.",
  "Enter a real date in DD/MM/YYYY format, for example 18/11/2026.":
    "Nhập ngày hợp lệ theo định dạng DD/MM/YYYY, ví dụ 18/11/2026.",
  "Only PDF, XLSX, JPG and PNG files are supported.": "Chỉ hỗ trợ tệp PDF, XLSX, JPG và PNG.",
  "This file is over the 10 MB limit.": "Tệp này vượt quá giới hạn 10 MB.",
  "This scan is too blurry to read.": "Bản quét này quá mờ để đọc.",
  "This file has already been added.": "Tệp này đã được thêm.",
  "Retake photo": "Chụp lại ảnh",
  "Remove duplicate": "Xóa tệp trùng",
  "No documents yet for this shipment": "Chưa có chứng từ cho lô hàng này",
  "Choose files to begin the document review.": "Chọn tệp để bắt đầu rà soát chứng từ.",
  "Unsupported file type": "Định dạng tệp không được hỗ trợ",
  "File over 10 MB": "Tệp vượt quá 10 MB",
  "Scan too blurry to read": "Bản quét quá mờ để đọc",
  "Same file uploaded twice": "Đã tải cùng một tệp hai lần",
  "Replace or remove files with errors before reading.":
    "Thay thế hoặc xóa các tệp bị lỗi trước khi đọc.",
  English: "Tiếng Anh",
  Vietnamese: "Tiếng Việt",
  "Values below come from this document, not from the order reference.":
    "Các giá trị bên dưới đến từ chứng từ này, không phải từ tham chiếu đơn hàng.",
  "Not present in source": "Không có trong nguồn",
  "Not present in source · does not block review": "Không có trong nguồn · không chặn việc rà soát",
  "Confirm only that the extraction accurately reflects this source document.":
    "Chỉ xác nhận rằng nội dung trích xuất phản ánh chính xác chứng từ nguồn này.",
  "Required only when saving a corrected reading. Source/order differences belong in Cross-check.":
    "Chỉ bắt buộc khi lưu nội dung đọc đã sửa. Khác biệt giữa nguồn và đơn hàng được xử lý ở bước Đối chiếu.",
  "Describe the extraction reading error…": "Mô tả lỗi đọc trích xuất…",
  "Any source differences still remain for Cross-check.":
    "Mọi khác biệt nguồn vẫn được giữ lại cho bước Đối chiếu.",
  "Restore or correct the required field before sending to cross-check.":
    "Khôi phục hoặc sửa trường bắt buộc trước khi gửi sang đối chiếu.",
  "Sent to cross-check": "Đã gửi sang đối chiếu",
  "Needs attention": "Cần chú ý",
  Clear: "Không có vấn đề",
  Error: "Lỗi",
  "No shipment has this status and search combination.":
    "Không có lô hàng nào phù hợp với trạng thái và nội dung tìm kiếm này.",
  "Phone-photo sample selected; camera access is not required":
    "Đã chọn ảnh mẫu từ điện thoại; không cần quyền truy cập máy ảnh",
  "Sample file set selected": "Đã chọn bộ tệp mẫu",
  "Local files added to this demo review": "Đã thêm tệp trên máy vào phiên rà soát demo",
  "Four documents read successfully": "Đã đọc thành công bốn chứng từ",
  "Three documents read; bill of lading is still missing":
    "Đã đọc ba chứng từ; vẫn còn thiếu vận đơn",
  "Invoice number": "Số hóa đơn",
  "Invoice date": "Ngày hóa đơn",
  SKU: "SKU",
  "Product description": "Mô tả sản phẩm",
  Unit: "Đơn vị",
  "Shipping destination": "Điểm đến giao hàng",
  "Unit price": "Đơn giá",
  Currency: "Tiền tệ",
  Amount: "Thành tiền",
  Cartons: "Số thùng",
  "Packing list number": "Số phiếu đóng gói",
  "Packing date": "Ngày đóng gói",
  "Bill of lading number": "Số vận đơn",
  Consignee: "Người nhận hàng",
  "Issue date": "Ngày phát hành",
  "Delivery note number": "Số phiếu giao hàng",
  "Delivery note date": "Ngày giao hàng",
  "A corrected value and modification reason are required.":
    "Cần nhập giá trị đã sửa và lý do chỉnh sửa.",
  "SO-1024 sent to cross-check": "SO-1024 đã được gửi sang đối chiếu",
  "Hours saved vs AI cost": "Giờ tiết kiệm so với chi phí AI",
  "18.5 h saved · S$6.40 AI cost this month":
    "Tiết kiệm 18,5 giờ · Chi phí AI S$6,40 trong tháng này",
  "Demo figures": "Số liệu demo",
  Notification: "Thông báo",
  "No matching notifications": "Không có thông báo phù hợp",
  "No audit records match": "Không có nhật ký phù hợp",
  "Current demo user": "Người dùng demo hiện tại",
  "Scenario preset": "Kịch bản mẫu",
  "Reset sample data": "Đặt lại dữ liệu mẫu",
  "Reset…": "Đặt lại…",
  "Counted on-hand quantity": "Số lượng kiểm kê thực tế",
  "Reason (required)": "Lý do (bắt buộc)",
  "Save physical count": "Lưu kiểm kê thực tế",
  "Record actual issue": "Ghi nhận xuất kho thực tế",
  "Actually issued quantity": "Số lượng thực tế đã xuất",
  "Issue note": "Ghi chú xuất kho",
  "Confirm actual issue": "Xác nhận xuất kho thực tế",
  "Record supplier confirmation": "Ghi nhận xác nhận nhà cung cấp",
  "Supporting note (required)": "Ghi chú chứng minh (bắt buộc)",
  "Record confirmation": "Ghi nhận xác nhận",
  "Export sample CSV": "Xuất CSV mẫu",
  Period: "Kỳ",
  Apply: "Áp dụng",
  Baseline: "Cơ bản",
  "Nothing uploaded": "Chưa tải lên gì",
  "Unsupported file": "Tệp không được hỗ trợ",
  "Duplicate upload": "Tải lên trùng lặp",
  "File too big": "Tệp quá lớn",
  "Unreadable scan": "Bản quét không đọc được",
  "Missing document": "Thiếu chứng từ",
  "Low confidence": "Độ tin cậy thấp",
  "Documents to review": "Chứng từ cần rà soát",
  "SO-1024 needs extraction review": "SO-1024 cần rà soát trích xuất",
  Open: "Mở",
  "0 items": "0 mục",
  "1 item": "1 mục",
  "At risk": "Có rủi ro",
  Current: "Hiện tại",
  Stale: "Dữ liệu cũ",
  "18.5 h saved this month · S$6.40 AI cost":
    "Tiết kiệm 18,5 giờ trong tháng này · Chi phí AI S$6,40",
  "18.9 h saved this month · S$6.52 AI cost":
    "Tiết kiệm 18,9 giờ trong tháng này · Chi phí AI S$6,52",
  "19.1 h saved this month · S$6.54 AI cost":
    "Tiết kiệm 19,1 giờ trong tháng này · Chi phí AI S$6,54",
  "SO-1024 · Sent to cross-check": "SO-1024 · Đã gửi sang đối chiếu",
  "4 of 4 documents": "4 trên 4 chứng từ",
  "3 of 4 documents": "3 trên 4 chứng từ",
  "4 of 4 files received": "Đã nhận 4 trên 4 tệp",
  "3 of 4 files received": "Đã nhận 3 trên 4 tệp",
  "0 of 4 files received": "Đã nhận 0 trên 4 tệp",
  "Not started": "Chưa bắt đầu",
  "Bill of lading BL-1024 has not been received. Add it before submitting for approval.":
    "Chưa nhận được vận đơn BL-1024. Hãy thêm chứng từ này trước khi gửi phê duyệt.",
  "No matching order found. PL-1099 refers to SO-1099, which isn't in Koda's order records, so it can't be checked yet.":
    "Không tìm thấy đơn hàng khớp. PL-1099 tham chiếu SO-1099, nhưng đơn hàng này không có trong hồ sơ đơn hàng của Koda nên chưa thể đối chiếu.",
  "Department approval": "Phê duyệt của bộ phận",
  "Shipping department decision": "Quyết định của bộ phận vận chuyển",
  "Ready for cross-check": "Sẵn sàng đối chiếu",
  "Next after extraction review": "Bước tiếp theo sau khi rà soát trích xuất",
  "Drag and drop shipment documents": "Kéo và thả chứng từ lô hàng",
  "PDF, Excel, JPG/PNG scans · up to 10 MB each":
    "PDF, Excel, bản quét JPG/PNG · tối đa 10 MB mỗi tệp",
  "Browse files": "Duyệt tệp",
  "No documents yet": "Chưa có chứng từ",
  "Add the shipment's invoice, packing list, bill of lading and delivery note.":
    "Thêm hóa đơn, phiếu đóng gói, vận đơn và phiếu giao hàng của lô hàng.",
  "This file type isn't supported. Upload PDF, Excel or an image.":
    "Loại tệp này không được hỗ trợ. Hãy tải lên PDF, Excel hoặc hình ảnh.",
  "BL-1024 is too blurry to read. Upload a clearer scan or enter the fields by hand.":
    "BL-1024 quá mờ để đọc. Hãy tải lên bản quét rõ hơn hoặc nhập các trường thủ công.",
  "Upload clearer scan": "Tải lên bản quét rõ hơn",
  "Enter by hand": "Nhập thủ công",
  "Remove file": "Xóa tệp",
  "Filed under SO-1024": "Được lưu trong SO-1024",
  High: "Cao",
  "Review confidence": "Cần rà soát",
  Scanned: "Đã quét",
  "Shipment files added": "Đã thêm tệp lô hàng",
  "Translated to English": "Dịch sang tiếng Anh",
  "English translation": "Bản dịch tiếng Anh",
  Original: "Bản gốc",
  "Vietnamese original": "Bản gốc tiếng Việt",
  "Select “Translated to English” to view an English reading. Original values are preserved.":
    "Chọn “Dịch sang tiếng Anh” để xem bản đọc tiếng Anh. Các giá trị gốc được giữ nguyên.",
  "Select “English translation” to view an English reading. Original values are preserved.":
    "Chọn “Bản dịch tiếng Anh” để xem bản đọc tiếng Anh. Các giá trị gốc được giữ nguyên.",
  "All extracted fields in this document have been confirmed.":
    "Tất cả các trường được trích xuất trong chứng từ này đã được xác nhận.",
  "Required only when correcting an AI reading. Document comparisons happen in Cross-check.":
    "Chỉ bắt buộc khi sửa nội dung AI đọc. Việc so sánh chứng từ diễn ra ở bước Đối chiếu.",
  "SO-1024 sent to cross-check. Mr Lim has been notified.":
    "SO-1024 đã được gửi sang đối chiếu. Mr Lim đã được thông báo.",
  "Sent with 1 missing document": "Đã gửi với 1 chứng từ bị thiếu",
  "SO-1024 is ready for cross-check": "SO-1024 đã sẵn sàng để đối chiếu",
  "SO-1024 sent with 1 missing document": "SO-1024 đã được gửi với 1 chứng từ bị thiếu",
  "Verified invoice date extraction": "Đã xác minh trích xuất ngày hóa đơn",
  "Invoice date verified for CI-1024": "Đã xác minh ngày hóa đơn cho CI-1024",
  "Switch role or load a coherent sample state.":
    "Chuyển vai trò hoặc tải một trạng thái mẫu nhất quán.",
  "Loading a preset restores its explicitly labelled coherent sample state.":
    "Tải kịch bản sẽ khôi phục trạng thái mẫu nhất quán được ghi rõ.",
  "Return all business records, notices and history to the selected preset.":
    "Khôi phục tất cả bản ghi nghiệp vụ, thông báo và lịch sử về kịch bản đã chọn.",
  "Shipping staff · document maker": "Nhân viên vận chuyển · người lập chứng từ",
  "Shipping head · document checker": "Trưởng bộ phận vận chuyển · người kiểm tra chứng từ",
  "AI-extracted fields are checked against each original document.":
    "Các trường do AI trích xuất được kiểm tra với từng chứng từ gốc.",
  "Send confirmed extraction to Cross-check": "Gửi bản trích xuất đã xác nhận sang Đối chiếu",
  "No document sets sent to cross-check": "Chưa có bộ chứng từ nào được gửi sang đối chiếu",
  "SO-1024 will appear here after Grace confirms the AI extraction.":
    "SO-1024 sẽ xuất hiện ở đây sau khi Grace xác nhận nội dung AI trích xuất.",
  "Open documents": "Mở chứng từ",
  "Date format unclear (DD/MM or MM/DD)": "Định dạng ngày không rõ (DD/MM hay MM/DD)",
  "Handwritten: could be 1 or 7": "Chữ viết tay: có thể là 1 hoặc 7",
  "Handwritten reference": "Tham chiếu viết tay",
  "Handwritten name": "Tên viết tay",
  "Handwritten description": "Mô tả viết tay",
  "Handwritten unit": "Đơn vị viết tay",
  "Handwritten destination": "Điểm đến viết tay",
  "Smudged scan": "Bản quét bị nhòe",
  "Confirm all high-confidence fields": "Xác nhận tất cả các trường có độ tin cậy cao",
  "High-confidence fields confirmed": "Đã xác nhận các trường có độ tin cậy cao",
  "All high-confidence fields are confirmed":
    "Tất cả các trường có độ tin cậy cao đã được xác nhận",
  "To confirm": "Chờ xác nhận",
  "4 documents read in 42 s · AI cost S$0.14 · about 35 min of manual typing saved":
    "Đã đọc 4 chứng từ trong 42 giây · Chi phí AI S$0,14 · tiết kiệm khoảng 35 phút nhập liệu thủ công",
  "Reading summary": "Tóm tắt đọc chứng từ",
  "AI extraction complete": "Đã hoàn tất trích xuất bằng AI",
  "CI-1024 is already filed under SO-1024. Replace it or remove this copy?":
    "CI-1024 đã được lưu trong SO-1024. Thay thế tệp cũ hay xóa bản sao này?",
  Replace: "Thay thế",
  Remove: "Xóa",
  Duplicate: "Trùng lặp",
  "Duplicate copy replaced the existing CI-1024": "Bản sao đã thay thế CI-1024 hiện có",
  "Duplicate copy removed": "Đã xóa bản sao",
  "Scanned handwritten original": "Bản gốc viết tay đã quét",
  "SO-1024 · 42 s reading · 35 min saved · S$0.14 AI cost":
    "SO-1024 · đọc trong 42 giây · tiết kiệm 35 phút · chi phí AI S$0,14",
  "This file is over 10 MB. Compress it or upload a smaller scan.":
    "Tệp này vượt quá 10 MB. Hãy nén tệp hoặc tải lên bản quét nhỏ hơn.",
  Accepted: "Đã chấp nhận",
  "Waiting for reply": "Đang chờ phản hồi",
  "Correct the value": "Sửa giá trị",
  "Accept as is": "Chấp nhận nguyên trạng",
  "Ask for clarification": "Yêu cầu làm rõ",
  "Possible typo": "Có thể nhập nhầm",
  "Value kept": "Giá trị được giữ",
  "Reason for accepting (required)": "Lý do chấp nhận (bắt buộc)",
  "Why is the source value acceptable?": "Vì sao giá trị nguồn có thể chấp nhận?",
  "Who confirmed it, and how?": "Ai đã xác nhận và xác nhận bằng cách nào?",
  "Enter a reason and a human verification note before accepting.":
    "Nhập lý do và ghi chú xác minh của con người trước khi chấp nhận.",
  "Counts as resolved": "Được tính là đã xử lý",
  "The status becomes Accepted. The original value stays on record for approval.":
    "Trạng thái chuyển thành Đã chấp nhận. Giá trị gốc vẫn được lưu để phê duyệt.",
  "Keep the value observed in the source document. Use this when the difference is expected and has been checked.":
    "Giữ giá trị ghi trên chứng từ nguồn. Dùng khi khác biệt là dự kiến và đã được kiểm tra.",
  "To (required)": "Người nhận (bắt buộc)",
  "Subject (required)": "Tiêu đề (bắt buộc)",
  "Body (required)": "Nội dung (bắt buộc)",
  "Choose a recipient": "Chọn người nhận",
  "To, subject and body are required.": "Bắt buộc nhập người nhận, tiêu đề và nội dung.",
  "Prototype: emails are not actually sent.": "Bản mẫu: email không thực sự được gửi.",
  "Mark as sent sets this difference to Waiting for reply. It stays unresolved and Mr Lim is notified.":
    "Đánh dấu đã gửi sẽ chuyển khác biệt này sang Đang chờ phản hồi. Khác biệt vẫn chưa được xử lý và Mr Lim sẽ nhận được thông báo.",
  "Copy email": "Sao chép email",
  "Mark as sent": "Đánh dấu đã gửi",
  "Reason and human verification note are required.":
    "Bắt buộc nhập lý do và ghi chú xác minh của con người.",
  "Add a short review note.": "Thêm một ghi chú rà soát ngắn.",
  "Review note": "Ghi chú rà soát",
  "Add a review note…": "Thêm ghi chú rà soát…",
  "SO-1024 approved. Document issues are cleared on the dashboard.":
    "SO-1024 đã được phê duyệt. Các vấn đề chứng từ đã được xóa khỏi bảng điều khiển.",
  "Showing history for": "Đang xem lịch sử của",
  "Evidence checked": "Đã kiểm tra bằng chứng",
  "Needs review": "Cần rà soát",
  "Approval scope": "Phạm vi phê duyệt",
  "This reviews source-document evidence only. Approval does not create production demand, update inventory or release a shipment.":
    "Bước này chỉ rà soát bằng chứng từ chứng từ nguồn. Phê duyệt không tạo nhu cầu sản xuất, không cập nhật tồn kho và không giải phóng lô hàng.",
  "Prepared by Grace · independently reviewed by shipping head":
    "Grace chuẩn bị · trưởng bộ phận vận chuyển rà soát độc lập",
  "Review originals, effective values and reasons before deciding.":
    "Rà soát giá trị gốc, giá trị hiệu lực và lý do trước khi quyết định.",
  "Verified corrections supported by the attached evidence.":
    "Các chỉnh sửa đã xác minh được hỗ trợ bởi bằng chứng đính kèm.",
  "Returned for review": "Đã trả lại để rà soát",
  "Return to cross-check": "Quay lại đối chiếu",
  "Return document set": "Trả lại bộ chứng từ",
  "Return reason (required)": "Lý do trả lại (bắt buộc)",
  "Describe what must be corrected…": "Mô tả nội dung cần sửa…",
  "Existing order record": "Hồ sơ đơn hàng hiện có",
  "Latest activity": "Hoạt động gần nhất",
  "Open issues": "Vấn đề chưa xử lý",
  "Source documents": "Chứng từ nguồn",
  "Original source values are preserved. Effective values appear only after verified resolution.":
    "Giá trị nguồn gốc được giữ nguyên. Giá trị hiệu lực chỉ xuất hiện sau khi xử lý đã xác minh.",
  "The observed source value remains preserved after resolution.":
    "Giá trị quan sát trong nguồn vẫn được giữ nguyên sau khi xử lý.",
  "This records an effective value; it does not alter the source document.":
    "Thao tác này ghi nhận giá trị hiệu lực; không thay đổi chứng từ nguồn.",
  "From the existing order record only; it is not verified evidence.":
    "Chỉ lấy từ hồ sơ đơn hàng hiện có; đây không phải bằng chứng đã xác minh.",
  "Enter a verified value, resolution reason and human verification note before saving.":
    "Nhập giá trị đã xác minh, lý do xử lý và ghi chú xác minh của con người trước khi lưu.",
  "Why is this effective value verified?": "Vì sao giá trị hiệu lực này đã được xác minh?",
  "Record the recount, corrected draft or item-code evidence checked…":
    "Ghi lại bằng chứng kiểm đếm lại, bản nháp đã sửa hoặc mã hàng đã kiểm tra…",
  "Enter a positive whole number": "Nhập số nguyên dương",
  "Enter the text verified from human evidence": "Nhập nội dung đã được con người xác minh",
  "Enter only after human verification": "Chỉ nhập sau khi con người xác minh",
  "Quantity must be a positive whole number.": "Số lượng phải là số nguyên dương.",
  "Original source · exact issue field": "Nguồn gốc · đúng trường có vấn đề",
  "The original document value is preserved. The order value is shown separately for comparison.":
    "Giá trị trên chứng từ gốc được giữ nguyên. Giá trị theo đơn hàng được hiển thị riêng để so sánh.",
  "Loaded quantity does not match the existing order.":
    "Số lượng đã xếp không khớp với đơn hàng hiện có.",
  "Incorrect destination could affect shipping paperwork.":
    "Điểm đến sai có thể ảnh hưởng đến giấy tờ vận chuyển.",
  "Source item code differs from the ordered product.":
    "Mã hàng trong nguồn khác với sản phẩm đã đặt.",
  "Approved shipping document set": "Đã phê duyệt bộ chứng từ vận chuyển",
  "Returned document set for review": "Đã trả lại bộ chứng từ để rà soát",
  "Submitted document set for approval": "Đã gửi bộ chứng từ để phê duyệt",
  "Sent clarification email": "Đã gửi email yêu cầu làm rõ",
  "Created pending clarification": "Đã tạo yêu cầu làm rõ đang chờ",
  "Cancelled document review": "Đã hủy rà soát chứng từ",
  "Resolved quantity difference": "Đã xử lý khác biệt số lượng",
  "Resolved sku difference": "Đã xử lý khác biệt SKU",
  "Resolved destination difference": "Đã xử lý khác biệt điểm đến",
  "Accepted quantity as is": "Đã chấp nhận nguyên trạng số lượng",
  "Accepted SKU as is": "Đã chấp nhận nguyên trạng SKU",
  "Accepted destination as is": "Đã chấp nhận nguyên trạng điểm đến",
  "Try another source feature or clear the current search.":
    "Thử tính năng nguồn khác hoặc xóa nội dung tìm kiếm hiện tại.",
  "Search submitted document sets...": "Tìm bộ chứng từ đã gửi...",
  "No items awaiting approval": "Không có mục nào chờ phê duyệt",
  "Document sets appear here only after all review issues are resolved and submitted.":
    "Bộ chứng từ chỉ xuất hiện ở đây sau khi mọi vấn đề rà soát đã được xử lý và gửi đi.",
  "Open cross-check queue": "Mở hàng đợi đối chiếu",
  "Submitted by": "Người gửi",
  Evidence: "Bằng chứng",
  "How do you want to handle this difference?": "Bạn muốn xử lý khác biệt này như thế nào?",
  "Waiting for a reply to a clarification email. Resolve that difference before submitting.":
    "Đang chờ phản hồi email yêu cầu làm rõ. Hãy xử lý khác biệt đó trước khi gửi.",
  "Email copied": "Đã sao chép email",
  "Marked as sent. Waiting for reply.": "Đã đánh dấu đã gửi. Đang chờ phản hồi.",
  "Submitted to Mr Lim for independent review": "Đã gửi Mr Lim để rà soát độc lập",
  "SO-1024 document set approved": "Bộ chứng từ SO-1024 đã được phê duyệt",
  "Returned to Grace for review": "Đã trả lại Grace để rà soát",
  "Returned by Mr Lim for review": "Mr Lim đã trả lại để rà soát",
  "Trace sample actions, values, reasons and actors.":
    "Theo dõi thao tác, giá trị, lý do và người thực hiện trong dữ liệu mẫu.",
  "All required extraction and differences reviewed":
    "Đã rà soát toàn bộ trích xuất bắt buộc và các khác biệt",
  "Confirmed against original source": "Đã xác nhận với chứng từ gốc",
  "Shipment document review": "Rà soát chứng từ lô hàng",
  "Review document sets matched to existing order records.":
    "Rà soát các bộ chứng từ đã khớp với hồ sơ đơn hàng hiện có.",
  "Additional evidence required.": "Cần bổ sung bằng chứng.",
  "Separate order reference · SO-1024": "Tham chiếu đơn hàng riêng · SO-1024",
  "Shipping document sets submitted for independent review.":
    "Các bộ chứng từ vận chuyển đã gửi để rà soát độc lập.",
  "SO-1024 · Evidence, resolutions and review decision":
    "SO-1024 · Bằng chứng, cách xử lý và quyết định rà soát",
  "Updates from both business features in one place.":
    "Cập nhật từ cả hai tính năng nghiệp vụ ở một nơi.",
  "Document set submitted by Grace": "Grace đã gửi bộ chứng từ",
  "Document set approved by Mr Lim": "Mr Lim đã phê duyệt bộ chứng từ",
  "Document set returned for review": "Bộ chứng từ đã được trả lại để rà soát",
  "Baseline • 20% approved": "Cơ sở • đã duyệt 20%",
  "Stale stock": "Tồn kho chưa cập nhật",
  "No shortages": "Không thiếu hụt",
  "No usage data": "Không có dữ liệu sử dụng",
  "Insufficient capacity": "Không đủ công suất",
  "Empty approval queue": "Hàng đợi phê duyệt trống",
  "Last counted": "Lần kiểm kê gần nhất",
  "This count looks very different": "Số đếm này lệch nhiều bất thường",
  "Enter the counted quantity as a whole number, 0 or more.":
    "Nhập số lượng kiểm kê là số nguyên từ 0 trở lên.",
  "You can't approve your own check": "Bạn không thể tự phê duyệt kết quả kiểm tra của mình",
  "Grace prepared the SO-1024 review, so someone independent has to approve it. Mr Lim (Shipping head) makes the approval decision.":
    "Grace đã chuẩn bị rà soát SO-1024, nên cần một người độc lập phê duyệt. Mr Lim (Trưởng bộ phận vận chuyển) là người ra quyết định phê duyệt.",
  "Enter the work order and a whole-number quantity of 1 or more before creating the request.":
    "Nhập lệnh sản xuất và số lượng là số nguyên từ 1 trở lên trước khi tạo yêu cầu.",
  "Save the draft rate first, then approve it.": "Hãy lưu tỷ lệ nháp trước, sau đó phê duyệt.",
  "Combined from handwritten slips": "Gộp từ phiếu viết tay",
  "Top customer · no late-delivery penalty · materials ready":
    "Khách hàng hàng đầu · không có phạt giao trễ · vật liệu sẵn sàng",
  "Important customer · late-delivery penalty · earliest need date · material shortage":
    "Khách hàng quan trọng · có phạt giao trễ · cần sớm nhất · thiếu vật liệu",
};

function App() {
  const [view, setView] = useState<View>("dashboard");
  const [aiDocumentMenuExpanded, setAiDocumentMenuExpanded] = useState(true);
  const [materialPlanningMenuExpanded, setMaterialPlanningMenuExpanded] = useState(true);
  const [role, setRole] = useState<Role>("Grace");
  const [signedIn, setSignedIn] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginErrors, setLoginErrors] = useState<{
    email?: string;
    password?: string;
    form?: string;
  }>({});
  const [scenario, setScenario] = useState<Scenario>("Baseline");
  const [modal, setModal] = useState<Modal>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [lang, setLang] = useState<"en" | "vi">("en");
  const [textSize, setTextSize] = useState<TextSize>("default");
  const [showTextSizeMenu, setShowTextSizeMenu] = useState(false);
  const [savedPrefs, setSavedPrefs] = useState({
    lang: "en",
    theme: "light",
    textSize: "default" as TextSize,
    activity: true,
    planning: true,
  });
  const [activityPref, setActivityPref] = useState(true);
  const [planningPref, setPlanningPref] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [extractionState, setExtractionState] = useState(createInitialExtractionState);
  const [selectedDocument, setSelectedDocument] = useState("CI-1024");
  const [selectedExtractionField, setSelectedExtractionField] = useState("invoiceDate");
  const [extractionEditValue, setExtractionEditValue] = useState("18/11/2026");
  const [extractionEditReason, setExtractionEditReason] = useState("");
  const [resolved, setResolved] = useState<Record<string, boolean>>({});
  const [resolutionRecords, setResolutionRecords] = useState<Record<string, ResolutionRecord>>({});
  const [clarifications, setClarifications] = useState<Record<string, string>>({});
  const [issueId, setIssueId] = useState("qty");
  const [verifiedValue, setVerifiedValue] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [showIssueOriginal, setShowIssueOriginal] = useState(false);
  const [resolveMode, setResolveMode] = useState<"correct" | "accept" | "ask">("correct");
  const [clarifyTo, setClarifyTo] = useState("");
  const [clarifySubject, setClarifySubject] = useState("");
  const [clarifyBody, setClarifyBody] = useState("");
  const [auditObjectFilter, setAuditObjectFilter] = useState<string | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [lastCounted, setLastCounted] = useState("Lan · 18 Nov · 08:40 SGT");
  const [selectedMaterial, setSelectedMaterial] = useState("MAT-OAK-PNL");
  const [selectedRequirementOrder, setSelectedRequirementOrder] = useState("SO-26041");
  const [requirementOrigin, setRequirementOrigin] = useState<View>("requirements");
  const [approval, setApproval] = useState<
    "review" | "pending" | "approved" | "returned" | "cancelled"
  >("review");
  const [wasteApproved, setWasteApproved] = useState(false);
  const [selectedWastageMaterial, setSelectedWastageMaterial] = useState("MAT-OAK-PNL");
  const [manualWasteRate, setManualWasteRate] = useState("20");
  const [draftWasteRates, setDraftWasteRates] = useState<Record<string, number | null>>({
    "MAT-OAK-PNL": null,
    "MAT-STEEL-KIT": null,
    "MAT-FABRIC": null,
  });
  const [approvedWasteRates, setApprovedWasteRates] = useState<Record<string, number>>({
    "MAT-OAK-PNL": 0.1,
    "MAT-STEEL-KIT": 0,
    "MAT-FABRIC": 0,
  });
  const [needsRecalc, setNeedsRecalc] = useState(false);
  const [recalced, setRecalced] = useState(false);
  const [onHand, setOnHand] = useState(100);
  const [proposal, setProposal] = useState<
    "draft" | "pending" | "supplier" | "confirmed" | "returned"
  >("draft");
  const [proposalQty, setProposalQty] = useState(98);
  const [priorityWeights, setPriorityWeights] = useState({
    customer: 40,
    penalty: 30,
    due: 30,
  });
  const [priorityReason, setPriorityReason] = useState("");
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>(initialRequisitions);
  const [handwrittenSlips, setHandwrittenSlips] =
    useState<HandwrittenSlip[]>(initialHandwrittenSlips);
  const [selectedRequisitionId, setSelectedRequisitionId] = useState("MR-26010");
  const [shortageView, setShortageView] = useState<
    "Current gaps" | "All requirements" | "Stale inputs"
  >("Current gaps");
  const [readinessQty, setReadinessQty] = useState(10);
  const [readinessReview, setReadinessReview] = useState(false);
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [audits, setAudits] = useState<Audit[]>(initialAudit);
  const [reason, setReason] = useState("");
  const [count, setCount] = useState("95");
  const [issueQty, setIssueQty] = useState("50");
  const [usageInputDraft, setUsageInputDraft] = useState("10");
  const [usageNetDraft, setUsageNetDraft] = useState("8");
  const [uploadStatus, setUploadStatus] = useState<"selected" | "processing" | "done">("selected");
  const [readingPhase, setReadingPhase] = useState(0);
  const [documentTypes, setDocumentTypes] = useState<Record<string, string>>(initialDocumentTypes);
  const [selectedUploadDocumentIds, setSelectedUploadDocumentIds] = useState(() =>
    documents.map((document) => document.id),
  );
  const [scenarioFilesAdded, setScenarioFilesAdded] = useState(false);
  const [resolvedUploadErrors, setResolvedUploadErrors] = useState<Record<string, boolean>>({});
  const [duplicateUpload, setDuplicateUpload] = useState(false);
  const [readingSummaryVisible, setReadingSummaryVisible] = useState(false);
  const [dnTranslationMode, setDnTranslationMode] = useState<"original" | "translated">("original");
  const [sentToCrosscheck, setSentToCrosscheck] = useState(false);
  const [usageRecords, setUsageRecords] = useState([
    { date: "14 Nov", work: "WO-25981", net: 40, input: 50 },
    { date: "16 Nov", work: "WO-25994", net: 24, input: 30 },
    { date: "17 Nov", work: "WO-26002", net: 16, input: 20 },
  ]);

  const tr = (s: string) => (lang === "vi" ? vi : en)[s] || s;
  const ui = (s: string) => (lang === "vi" ? viInterface[s] || vi[s] : en[s]) || s;
  const translateInterfaceText = (text: string) => {
    if (viInterface[text]) return viInterface[text];
    if (text.includes(" · Evidence: ")) return text.replace(" · Evidence: ", " · Bằng chứng: ");
    if (/^Clarification email sent for \S+ .+\. Waiting for reply\.$/.test(text))
      return text.replace(
        /^Clarification email sent for (\S+) (.+)\. Waiting for reply\.$/,
        "Đã gửi email yêu cầu làm rõ cho $1 ($2). Đang chờ phản hồi.",
      );
    if (/^\d+ fields confirmed$/.test(text))
      return text.replace("fields confirmed", "trường đã xác nhận");
    if (/^\d+ review-confidence fields left for manual checking$/.test(text))
      return text.replace(
        "review-confidence fields left for manual checking",
        "trường cần rà soát được để lại cho kiểm tra thủ công",
      );
    if (/^\d+ panels · gap \d+$/.test(text))
      return text.replace(/^(\d+) panels · gap (\d+)$/, "$1 tấm · thiếu $2");
    if (/^Approved wastage rate v\d+ · /.test(text))
      return text.replace("Approved wastage rate", "Tỷ lệ hao hụt đã duyệt");
    if (/^SO-1024 · Customer A · \d+ oak dining tables$/.test(text))
      return text.replace("oak dining tables", "bàn ăn gỗ sồi");
    if (text.endsWith(" stock detail")) return text.replace(" stock detail", " · chi tiết tồn kho");
    if (/^Review (CI|PL|BL|DN)-1024$/.test(text)) return text.replace("Review", "Rà soát");
    if (/^\d+ of \d+$/.test(text)) return text.replace("of", "trên");
    if (/^\d+ of 4 documents$/.test(text))
      return text.replace("of", "trên").replace("documents", "chứng từ");
    if (/^\d+ source documents$/.test(text))
      return text.replace("source documents", "chứng từ nguồn");
    if (/^\d+ open differences?$/.test(text))
      return text.replace(/open differences?/, "khác biệt chưa xử lý");
    if (/^\d+ panels remain uncovered$/.test(text))
      return text.replace("panels remain uncovered", "tấm vẫn chưa được đáp ứng");
    if (/^SO-1024 has \d+ open source differences? across four documents\.$/.test(text))
      return text
        .replace("has", "có")
        .replace(/open source differences?/, "khác biệt nguồn chưa xử lý")
        .replace("across four documents.", "trên bốn chứng từ.");
    if (/^SO-26041 needs \d+ panels with a current gap of \d+ panels\.$/.test(text))
      return text
        .replace("needs", "cần")
        .replace("panels with a current gap of", "tấm, hiện còn thiếu")
        .replace(/ panels\.$/, " tấm.");
    if (/^Oak panels · \d+ available$/.test(text))
      return text.replace("Oak panels", "Tấm gỗ sồi").replace("available", "khả dụng");
    if (/^Steel kits · \d+ available$/.test(text))
      return text.replace("Steel kits", "Bộ thép").replace("available", "khả dụng");
    if (/^Available \d+$/.test(text)) return text.replace("Available", "Khả dụng");
    if (/^Need \d+$/.test(text)) return text.replace("Need", "Nhu cầu");
    if (/^\d+ panels$/.test(text)) return text.replace("panels", "tấm");
    if (/^\d+ tables$/.test(text)) return text.replace("tables", "bàn");
    if (/^\d+ kits$/.test(text)) return text.replace("kits", "bộ");
    if (/^\d+ records$/.test(text)) return text.replace("records", "bản ghi");
    if (/^Based on \d+ sample records$/.test(text))
      return text.replace("Based on", "Dựa trên").replace("sample records", "bản ghi mẫu");
    if (/^Approve \d+(?:\.\d+)?% as new version$/.test(text))
      return text.replace("Approve", "Phê duyệt").replace("as new version", "làm phiên bản mới");
    if (/^\d+ materials$/.test(text)) return text.replace("materials", "vật liệu");
    if (/^\d+(?:\.\d+)? h saved$/.test(text)) return text.replace("h saved", "giờ tiết kiệm");
    if (/^\d+ documents read successfully$/.test(text))
      return text.replace("documents read successfully", "chứng từ đã được đọc thành công");
    if (/^\d+ documents read; bill of lading is still missing$/.test(text))
      return text.replace(
        "documents read; bill of lading is still missing",
        "chứng từ đã được đọc; vẫn còn thiếu vận đơn",
      );
    if (/^\d+ fields confirmed\. \d+ needs? your check\.$/.test(text)) {
      const [, confirmed, review] =
        text.match(/^(\d+) fields confirmed\. (\d+) needs? your check\.$/) || [];
      return `Đã xác nhận ${confirmed} trường. ${review} trường cần bạn kiểm tra.`;
    }
    if (/^Confirmed \d+ high-confidence fields$/.test(text)) {
      const count = text.match(/\d+/)?.[0] || "0";
      return `Đã xác nhận ${count} trường có độ tin cậy cao`;
    }
    if (text.startsWith("Switched to ")) return text.replace("Switched to", "Đã chuyển sang");
    if (text.endsWith(" highlighted")) {
      const target = text.replace(" highlighted", "");
      const [object, field] = target.split(" · ");
      return `${object}${field ? ` · ${viInterface[field] || field}` : ""} đã được tô sáng`;
    }
    if (text.includes(" submitted")) return text.replace(" submitted", " đã được gửi");
    if (text.includes(" saved")) return text.replace(" saved", " đã được lưu");
    if (text.includes(" verified")) return text.replace(" verified", " đã được xác minh");
    if (text.includes(" restored")) return text.replace(" restored", " đã được khôi phục");
    if (text.endsWith(" removed from this selection"))
      return `${text.replace(" removed from this selection", "")} đã được xóa khỏi lựa chọn`;
    if (text.endsWith(" document type updated"))
      return `Đã cập nhật loại chứng từ cho ${text.replace(" document type updated", "")}`;
    if (/^\d+\/\d+ confirmed$/.test(text)) return text.replace("confirmed", "đã xác nhận");
    if (text.startsWith("Source location:"))
      return text.replace("Source location:", "Vị trí nguồn:").replace("original", "giá trị gốc");
    if (text.startsWith("Verify ") && text.endsWith(" from original"))
      return text.replace("Verify", "Xác minh").replace("from original", "từ bản gốc");
    if (text.startsWith("Original extraction:"))
      return text
        .replace("Original extraction:", "Trích xuất ban đầu:")
        .replace("edited by", "được sửa bởi");
    if (text.includes(" confidence · source:"))
      return text
        .replace("High confidence", "Độ tin cậy cao")
        .replace("Review confidence", "Cần rà soát")
        .replace("source:", "nguồn:");
    if (text.endsWith(" is not present in this source"))
      return `${text.replace(" is not present in this source", "")} không có trong nguồn này`;
    if (text.endsWith(" saved with its modification reason")) {
      const field = text.replace(" saved with its modification reason", "");
      return `${viInterface[field] || field} đã được lưu cùng lý do chỉnh sửa`;
    }
    if (text.includes(" verified for "))
      return text.replace(/^(.+) verified for (.+)$/, (_, field, object) => {
        const translatedField = viInterface[field] || field;
        return `Đã xác minh ${translatedField.toLowerCase()} cho ${object}`;
      });
    if (text.startsWith("Verified ") && text.endsWith(" extraction")) {
      const field = text.slice("Verified ".length, -" extraction".length);
      return `Đã xác minh trích xuất ${(viInterface[field] || field).toLowerCase()}`;
    }
    if (text.startsWith("Corrected extracted ")) {
      const field = text.slice("Corrected extracted ".length);
      return `Đã sửa nội dung trích xuất ${(viInterface[field] || field).toLowerCase()}`;
    }
    if (text.endsWith(" sample state loaded")) {
      const preset = text.slice(0, -" sample state loaded".length);
      return `Đã tải trạng thái mẫu ${viInterface[preset] || preset}`;
    }
    return text;
  };
  useEffect(() => {
    if (lang !== "vi") return;
    const root = document.querySelector(".app");
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (
        parent &&
        !parent.closest(".paper") &&
        !parent.closest("[data-preserve-language]") &&
        !["SCRIPT", "STYLE", "OPTION"].includes(parent.tagName)
      ) {
        const original = node.nodeValue || "";
        const trimmed = original.trim();
        const translated = translateInterfaceText(trimmed);
        if (trimmed && translated !== trimmed) {
          node.nodeValue = original.replace(trimmed, translated);
        }
      }
      node = walker.nextNode();
    }
    root
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[placeholder]")
      .forEach((input) => {
        const placeholder = input.getAttribute("placeholder") || "";
        const translated = viInterface[placeholder];
        if (translated) input.setAttribute("placeholder", translated);
      });
  });
  const available = Math.max(0, onHand - 20);
  const activeRate = approvedWasteRates["MAT-OAK-PNL"] * 100;
  const gross = Math.ceil(160 / (1 - activeRate / 100));
  const supplierSupply = proposal === "confirmed" ? proposalQty : 0;
  const gap = Math.max(0, gross - available - supplierSupply);
  const proposalQuantityValid =
    Number.isInteger(proposalQty) && proposalQty >= 1 && proposalQty <= 98;
  const scenarioHasNoFiles =
    (scenario === "Nothing uploaded" || scenario === "No documents yet for this shipment") &&
    !scenarioFilesAdded;
  const scenarioMissingBillOfLading = scenario === "Missing document" && !scenarioFilesAdded;
  const scenarioMissingCommercialInvoice =
    scenario === "Missing commercial invoice" && !scenarioFilesAdded;
  const activeDocumentIds = documents
    .filter(
      (document, index) =>
        !scenarioHasNoFiles &&
        selectedUploadDocumentIds.includes(document.id) &&
        !(scenarioMissingBillOfLading && index === 2) &&
        !(scenarioMissingCommercialInvoice && document.id === "CI-1024"),
    )
    .map((document) => document.id);
  const commercialInvoiceMissing = !activeDocumentIds.includes("CI-1024");
  const missingDocument = documents.find((document) => !activeDocumentIds.includes(document.id));
  const fieldConfidence = (documentId: string, field: ExtractionField) =>
    scenario === "Low confidence" && lowConfidenceFields[documentId]?.includes(field.key)
      ? "Review"
      : documentId === "DN-1024" && !["sku", "quantity"].includes(field.key)
        ? "High"
        : field.confidence || "High";
  const confidencePercent = (documentId: string, field: ExtractionField) => {
    if (documentId === "CI-1024" && field.key === "invoiceDate") return 68;
    const seed = (documentId + field.key).split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    return fieldConfidence(documentId, field) === "Review" ? 55 + (seed % 21) : 92 + (seed % 8);
  };
  const documentConfidencePercent = (documentId: string) => {
    const fields = (documentSamples[documentId]?.fields || []).filter(
      (field) => field.present !== false,
    );
    return fields.length
      ? Math.min(...fields.map((field) => confidencePercent(documentId, field)))
      : 95;
  };
  const fieldReviewReason = (documentId: string, field: ExtractionField) => {
    if (fieldConfidence(documentId, field) === "High") return "";
    if (field.reviewReason) return field.reviewReason;
    if (scenario === "Low confidence" && lowConfidenceFields[documentId]?.includes(field.key)) {
      if (documentId === "PL-1024") return "Smudged scan";
      if (documentId === "BL-1024") return "Smudged scan";
      return "Handwritten: could be 1 or 7";
    }
    return "";
  };
  const extractionBlockers = Object.entries(documentSamples).flatMap(([documentId, document]) =>
    activeDocumentIds.includes(documentId)
      ? document.fields
          .filter(
            (field) =>
              field.present !== false && !extractionState[documentId]?.[field.key]?.confirmed,
          )
          .map((field) => ({ documentId, field }))
      : [],
  );
  const extractionPending = extractionBlockers.map((blocker) => blocker.field);
  const extractionConfirmed = extractionPending.length === 0;
  const activeIssues = issues.filter((issue) => activeDocumentIds.includes(issue.doc));
  const resolvedCount = activeIssues.filter((issue) => resolved[issue.id]).length;
  const openIssueCount = activeIssues.length - resolvedCount;
  const allResolved = resolvedCount === activeIssues.length;
  const hasAllDocuments = activeDocumentIds.length === documents.length;
  const hasMatchedOrder =
    scenario !== "No matching record" && scenario !== "Unmatched document set";
  const hasOpenClarifications = Object.keys(clarifications).some(
    (id) => !resolved[id] && activeIssues.some((issue) => issue.id === id),
  );
  const shipmentReady =
    hasMatchedOrder &&
    hasAllDocuments &&
    extractionConfirmed &&
    (scenario === "No issues" || allResolved) &&
    !hasOpenClarifications &&
    approval !== "cancelled";
  const docOpen = scenario === "No issues" ? 0 : !hasMatchedOrder ? 1 : openIssueCount;
  const dashboardDocLine =
    !hasMatchedOrder && sentToCrosscheck
      ? lang === "vi"
        ? "SO-1099 · không tìm thấy đơn hàng khớp"
        : "SO-1099 · no matching order found"
      : approval === "approved"
        ? lang === "vi"
          ? "SO-1024 đã được phê duyệt · không còn vấn đề chứng từ"
          : "SO-1024 approved · no open document issues"
        : approval === "pending"
          ? lang === "vi"
            ? "SO-1024 · đang chờ Mr Lim phê duyệt"
            : "SO-1024 · waiting for Mr Lim's approval"
          : sentToCrosscheck
            ? lang === "vi"
              ? `SO-1024 · ${docOpen} vấn đề chưa xử lý trong đối chiếu`
              : `SO-1024 · ${docOpen} open ${docOpen === 1 ? "issue" : "issues"} in cross-check`
            : activeDocumentIds.length === 0
              ? lang === "vi"
                ? "SO-1024 đang chờ chứng từ"
                : "SO-1024 is waiting for documents"
              : lang === "vi"
                ? "SO-1024 cần rà soát trích xuất"
                : "SO-1024 needs extraction review";
  const usageTotals = useMemo(
    () =>
      usageRecords.reduce((a, r) => ({ net: a.net + r.net, input: a.input + r.input }), {
        net: 0,
        input: 0,
      }),
    [usageRecords],
  );
  const usageRate = usageTotals.input
    ? Math.round(((usageTotals.input - usageTotals.net) / usageTotals.input) * 100)
    : 0;
  const suggestedGross = Math.ceil(160 / (1 - usageRate / 100));
  const suggestedGap = Math.max(0, suggestedGross - available - supplierSupply);
  const wastageMaterials = [
    { id: "MAT-OAK-PNL", label: "Oak panels · oak-table production", suggestion: usageRate },
    { id: "MAT-STEEL-KIT", label: "Steel kits · chair production", suggestion: 0 },
    { id: "MAT-FABRIC", label: "Fabric · cushion production", suggestion: 5 },
  ];
  const selectedWastage =
    wastageMaterials.find((material) => material.id === selectedWastageMaterial) ||
    wastageMaterials[0];
  const selectedEvidenceCount =
    scenario === "No usage data" && selectedWastageMaterial === "MAT-OAK-PNL"
      ? 0
      : selectedWastageMaterial === "MAT-OAK-PNL"
        ? usageRecords.length
        : 2;
  const selectedApprovedRate = approvedWasteRates[selectedWastageMaterial] * 100;
  const manualRateNumber = Number(manualWasteRate);
  const manualRateValid =
    /^\d+(\.\d{1,2})?$/.test(manualWasteRate) && manualRateNumber >= 0 && manualRateNumber < 100;
  const freshness = scenario === "Stale stock" ? "5 days old" : "18 Nov · 08:40 SGT";
  const selectedRequisition =
    requisitions.find((record) => record.id === selectedRequisitionId) || requisitions[0];
  const req = selectedRequisition.status;
  const updateSelectedRequisition = (updates: Partial<RequisitionRecord>) =>
    setRequisitions((records) =>
      records.map((record) =>
        record.id === selectedRequisitionId ? { ...record, ...updates } : record,
      ),
    );
  const createNewRequisition = () => {
    const nextNumber =
      Math.max(...requisitions.map((record) => Number(record.id.split("-")[1]))) + 1;
    const fresh: RequisitionRecord = {
      id: `MR-${nextNumber}`,
      workOrder: `WO-${nextNumber}`,
      material: "MAT-OAK-PNL",
      quantity: 50,
      purpose: `WO-${nextNumber} production issue`,
      status: "draft",
    };
    setRequisitions((records) => [...records, fresh]);
    setSelectedRequisitionId(fresh.id);
    setReason("");
    setIssueQty(String(fresh.quantity));
    navigate("requisition-detail");
  };
  const canApproveDoc = role === "Mr Lim";
  const canPlan = role === "Minh";
  const canApprovePlan = role === "Mai";
  const canWarehouse = role === "Lan";
  const notify = (issue: string, object: string, source: string, to: View) =>
    setNotices((n) => [
      {
        id: Date.now(),
        source,
        object,
        issue,
        time: "18 Nov 2026 · 10:24 SGT",
        read: false,
        view: to,
      },
      ...n,
    ]);
  const log = (
    action: string,
    object: string,
    feature: string,
    to: View,
    extra: Partial<Audit> = {},
  ) =>
    setAudits((a) => [
      {
        actor: role,
        role: roleInfo[role],
        feature,
        object,
        action,
        time: "18 Nov 2026 · 10:24 SGT",
        view: to,
        ...extra,
      },
      ...a,
    ]);
  const canAccessView = (target: View, accountRole: Role = role) =>
    roleViews[accountRole].includes(target);
  const logAuthentication = (action: "Signed in" | "Signed out", accountRole: Role) =>
    setAudits((items) => [
      {
        actor: accountRole,
        role: roleInfo[accountRole],
        feature: "Authentication",
        object: demoAccounts.find((account) => account.role === accountRole)?.email || accountRole,
        action,
        time: "18 Nov 2026 · 10:24 SGT",
        view: "audit",
      },
      ...items,
    ]);
  const signInAsRole = (accountRole: Role) => {
    setRole(accountRole);
    setSignedIn(true);
    setView("dashboard");
    setLoginErrors({});
    logAuthentication("Signed in", accountRole);
  };
  const handleLogin = () => {
    const email = loginEmail.trim().toLowerCase();
    const nextErrors: { email?: string; password?: string; form?: string } = {};
    if (!email) nextErrors.email = "Enter your work email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = "Enter a valid email.";
    if (!loginPassword) nextErrors.password = "Enter your password.";
    if (nextErrors.email || nextErrors.password) {
      setLoginErrors(nextErrors);
      return;
    }
    const account = demoAccounts.find((candidate) => candidate.email === email);
    if (!account || loginPassword !== "demo1234") {
      setLoginErrors({ form: "Email or password is incorrect." });
      return;
    }
    signInAsRole(account.role);
  };
  const signOut = () => {
    logAuthentication("Signed out", role);
    setSignedIn(false);
    setModal(null);
    setLoginEmail("");
    setLoginPassword("");
    setLoginErrors({});
    setShowLoginPassword(false);
  };
  const accessTooltip = (target: View) => {
    const requiredRole = preferredRoleForView[target] || "Grace";
    return lang === "vi"
      ? `Đăng nhập với vai trò ${requiredRole} để mở trang này.`
      : `Sign in as ${requiredRole} to open this.`;
  };
  const success = (s: string) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(lang === "vi" ? translateInterfaceText(s) : s);
    toastTimer.current = window.setTimeout(() => {
      setToast("");
      toastTimer.current = null;
    }, 2800);
  };
  const navigate = (v: View) => {
    setShowTextSizeMenu(false);
    setView(v);
    setSearch("");
    setFilter("All");
    setAuditObjectFilter(null);
  };
  const reset = (preset: Scenario = scenario) => {
    const invoiceMissing = preset === "Missing commercial invoice";
    setScenario(preset);
    setExtractionState(createInitialExtractionState(preset === "Low confidence"));
    setSelectedDocument(invoiceMissing ? "PL-1024" : "CI-1024");
    setSelectedExtractionField(invoiceMissing ? "documentNo" : "invoiceDate");
    setExtractionEditValue(invoiceMissing ? "PL-1024" : "18/11/2026");
    setExtractionEditReason("");
    setResolved({});
    setResolutionRecords({});
    setClarifications({});
    setAuditObjectFilter(null);
    setDecisionNote("");
    setLastCounted("Lan · 18 Nov · 08:40 SGT");
    setVerifiedValue("");
    setEvidenceNote("");
    setShowIssueOriginal(false);
    setSelectedMaterial("MAT-OAK-PNL");
    setSelectedRequirementOrder("SO-26041");
    setRequirementOrigin("requirements");
    setApproval("review");
    setWasteApproved(preset === "Baseline • 20% approved");
    setSelectedWastageMaterial("MAT-OAK-PNL");
    setManualWasteRate("20");
    setDraftWasteRates({
      "MAT-OAK-PNL": null,
      "MAT-STEEL-KIT": null,
      "MAT-FABRIC": null,
    });
    setApprovedWasteRates({
      "MAT-OAK-PNL": preset === "Baseline • 20% approved" ? 0.2 : 0.1,
      "MAT-STEEL-KIT": 0,
      "MAT-FABRIC": 0,
    });
    setNeedsRecalc(false);
    setRecalced(preset === "Baseline • 20% approved");
    setOnHand(100);
    setProposal("draft");
    setProposalQty(preset === "Baseline • 20% approved" ? 120 : 98);
    setPriorityWeights({ customer: 40, penalty: 30, due: 30 });
    setPriorityReason("");
    setRequisitions(initialRequisitions);
    setHandwrittenSlips(initialHandwrittenSlips);
    setSelectedRequisitionId("MR-26010");
    setShortageView("Current gaps");
    setReadinessQty(10);
    setReadinessReview(false);
    setUsageInputDraft("10");
    setUsageNetDraft("8");
    setNotices(initialNotices);
    setAudits(initialAudit);
    setUploadStatus("selected");
    setReadingPhase(0);
    setDocumentTypes(initialDocumentTypes);
    setSelectedUploadDocumentIds(documents.map((document) => document.id));
    setScenarioFilesAdded(false);
    setResolvedUploadErrors({});
    setDuplicateUpload(preset === "Duplicate upload");
    setReadingSummaryVisible(false);
    setDnTranslationMode("original");
    setSentToCrosscheck(preset === "Missing document" || preset === "Unmatched document set");
    setUsageRecords([
      { date: "14 Nov", work: "WO-25981", net: 40, input: 50 },
      { date: "16 Nov", work: "WO-25994", net: 24, input: 30 },
      { date: "17 Nov", work: "WO-26002", net: 16, input: 20 },
    ]);
    setModal(null);
    success(`${preset} sample state loaded`);
  };
  const resolveIssue = () => {
    const i = issues.find((x) => x.id === issueId)!;
    const effective = verifiedValue.trim();
    const numericInvalid = i.id === "qty" && (!/^\d+$/.test(effective) || Number(effective) <= 0);
    if (!effective || numericInvalid || !reason.trim() || !evidenceNote.trim()) {
      success(
        numericInvalid
          ? "Enter a positive whole-number quantity."
          : "Verified value, reason and verification note are required.",
      );
      return;
    }
    const record: ResolutionRecord = {
      effective,
      reason: reason.trim(),
      evidence: evidenceNote.trim(),
      actor: role,
      time: "18 Nov 2026 · 10:24 SGT",
    };
    setResolved((r) => ({ ...r, [issueId]: true }));
    setResolutionRecords((records) => ({ ...records, [issueId]: record }));
    setClarifications((items) => {
      const next = { ...items };
      delete next[issueId];
      return next;
    });
    log(
      `Resolved ${i.field.toLowerCase()} difference`,
      "SO-1024",
      "AI Document Checking",
      "crosscheck-detail",
      {
        original: i.observed,
        effective,
        reason: `${record.reason} · Evidence: ${record.evidence}`,
      },
    );
    setModal(null);
    setReason("");
    setVerifiedValue("");
    setEvidenceNote("");
    success(`${i.doc} resolution saved`);
  };
  const openIssue = (id: string) => {
    const target = issues.find((x) => x.id === id)!;
    const draft = clarificationDraft(target);
    setIssueId(id);
    setReason("");
    setVerifiedValue("");
    setEvidenceNote("");
    setShowIssueOriginal(false);
    setResolveMode("correct");
    setClarifyTo(draft.to);
    setClarifySubject(draft.subject);
    setClarifyBody(draft.body);
    setModal("resolve");
  };
  const issueStatusLabel = (id: string) =>
    resolved[id]
      ? resolutionRecords[id]?.accepted
        ? "Accepted"
        : "Resolved"
      : clarifications[id]
        ? "Waiting for reply"
        : "View issue";
  const nearMissText = (issue: (typeof issues)[number]) => {
    const kind = nearMissKind(issue.field, issue.observed, issue.expected);
    if (!kind) return "";
    const notListed = !kodaProductCodes.includes(issue.observed);
    if (lang === "vi") {
      return (
        (kind === "swap"
          ? `Có vẻ hai chữ số bị đảo chỗ: ${issue.observed} và ${issue.expected}.`
          : `Chỉ khác một ký tự: ${issue.observed} và ${issue.expected}.`) +
        (notListed ? ` ${issue.observed} không có trong danh mục sản phẩm của Koda.` : "")
      );
    }
    return (
      (kind === "swap"
        ? `Looks like two digits were swapped: ${issue.observed} vs ${issue.expected}.`
        : `Only one character is different: ${issue.observed} vs ${issue.expected}.`) +
      (notListed ? ` ${issue.observed} is not in Koda's product list.` : "")
    );
  };
  const clearIssueClarification = (id: string) =>
    setClarifications((items) => {
      const next = { ...items };
      delete next[id];
      return next;
    });
  const acceptIssue = () => {
    const i = issues.find((x) => x.id === issueId)!;
    if (!reason.trim() || !evidenceNote.trim()) {
      success("Reason and human verification note are required.");
      return;
    }
    const record: ResolutionRecord = {
      effective: i.observed,
      reason: reason.trim(),
      evidence: evidenceNote.trim(),
      actor: role,
      time: "18 Nov 2026 · 10:24 SGT",
      accepted: true,
    };
    setResolved((r) => ({ ...r, [issueId]: true }));
    setResolutionRecords((records) => ({ ...records, [issueId]: record }));
    clearIssueClarification(issueId);
    log(
      `Accepted ${fieldLabel(i.field)} as is`,
      "SO-1024",
      "AI Document Checking",
      "crosscheck-detail",
      {
        original: i.observed,
        effective: i.observed,
        reason: `${record.reason} · Evidence: ${record.evidence}`,
      },
    );
    setModal(null);
    setReason("");
    setVerifiedValue("");
    setEvidenceNote("");
    success(lang === "vi" ? `Đã chấp nhận nguyên trạng cho ${i.doc}` : `${i.doc} accepted as is`);
  };
  const clarificationEmailText = () =>
    `To: ${clarifyTo}\nSubject: ${clarifySubject}\n\n${clarifyBody}`;
  const copyClarificationEmail = () => {
    const text = clarificationEmailText();
    const copied = () => success(lang === "vi" ? "Đã sao chép email" : "Email copied");
    const failed = () =>
      success(
        lang === "vi"
          ? "Không thể sao chép trong bản xem trước này"
          : "Copy is not available in this preview",
      );
    let ok = false;
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand("copy");
      document.body.removeChild(area);
    } catch {
      ok = false;
    }
    if (ok) {
      copied();
      return;
    }
    if (!navigator.clipboard?.writeText) {
      failed();
      return;
    }
    Promise.race([
      navigator.clipboard.writeText(text).then(() => true),
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 1200)),
    ]).then((done) => (done ? copied() : failed()), failed);
  };
  const markClarificationSent = () => {
    const i = issues.find((x) => x.id === issueId)!;
    if (!clarifyTo.trim() || !clarifySubject.trim() || !clarifyBody.trim()) {
      success("To, subject and body are required.");
      return;
    }
    setClarifications((items) => ({ ...items, [issueId]: `Email sent to ${clarifyTo}` }));
    log("Sent clarification email", "SO-1024", "AI Document Checking", "crosscheck-detail", {
      original: i.observed,
      reason: `To ${clarifyTo} · ${clarifySubject}`,
    });
    notify(
      `Clarification email sent for ${i.doc} ${fieldLabel(i.field)}. Waiting for reply.`,
      "SO-1024",
      "AI Document Checking",
      "crosscheck-detail",
    );
    setModal(null);
    setReason("");
    setVerifiedValue("");
    setEvidenceNote("");
    success(
      lang === "vi"
        ? "Đã đánh dấu đã gửi. Đang chờ phản hồi."
        : "Marked as sent. Waiting for reply.",
    );
  };
  const openOrderHistory = (orderId: string) => {
    navigate("audit");
    setAuditObjectFilter(orderId);
  };
  const openRequirement = (orderId: string, origin: View) => {
    setSelectedRequirementOrder(orderId);
    setRequirementOrigin(origin);
    setView("requirement-detail");
  };
  const titleMap: Record<View, string> = {
    dashboard: "Dashboard",
    documents: "Shipments & Documents",
    upload: "Add shipment documents",
    extraction: "Extraction review",
    crosscheck: "Cross-check",
    "crosscheck-detail": "Cross-check results",
    approvals: "Approvals",
    "approval-detail": "Approval detail",
    notifications: "Notifications",
    audit: "Audit Logs",
    settings: "Settings",
    stock: "Stock",
    requirements: "Material requirements",
    "requirement-detail": "Requirement detail",
    shortages: "Shortages",
    priorities: "Production priorities",
    purchases: "Purchase suggestions",
    "purchase-detail": "Purchase proposal",
    usage: "Production usage",
    wastage: "Wastage rates",
    "wastage-review": "Wastage review",
    requisitions: "Material requisitions",
    "requisition-detail": "Material requisition",
    readiness: "Production readiness",
    report: "Wastage report",
  };
  const navSections = [
    { label: "Dashboard", icon: "home", items: [["Dashboard", "dashboard"]] },
    {
      label: "AI Document Checking",
      icon: "doc",
      items: [
        ["Shipments & Documents", "documents"],
        ["Cross-check", "crosscheck"],
        ["Approvals", "approvals"],
      ],
    },
    {
      label: "Material Planning",
      icon: "box",
      groups: [
        {
          label: "Stock & planning",
          items: [
            ["Stock", "stock"],
            ["Material requirements", "requirements"],
            ["Shortages", "shortages"],
            ["Production priorities", "priorities"],
            ["Purchase suggestions", "purchases"],
          ],
        },
        {
          label: "Usage & readiness",
          items: [
            ["Production usage", "usage"],
            ["Wastage rates", "wastage"],
            ["Material requisitions", "requisitions"],
            ["Production readiness", "readiness"],
            ["Wastage report", "report"],
          ],
        },
      ],
    },
    {
      label: "Support",
      icon: "bell",
      items: [
        ["Notifications", "notifications"],
        ["Audit Logs", "audit"],
      ],
    },
  ] as any[];
  const visibleNavSections = navSections
    .map((section) => ({
      ...section,
      items: section.items?.filter((item: [string, View]) => canAccessView(item[1])),
      groups: section.groups
        ?.map((group: any) => ({
          ...group,
          items: group.items.filter((item: [string, View]) => canAccessView(item[1])),
        }))
        .filter((group: any) => group.items.length > 0),
    }))
    .filter(
      (section) =>
        (section.items && section.items.length > 0) ||
        (section.groups && section.groups.length > 0),
    );
  const businessAction = (message: string) => (
    <div className="restriction">
      <Icon name="alert" size={16} />
      {message}
    </div>
  );

  const PageHeader = ({ eyebrow, actions }: { eyebrow?: string; actions?: React.ReactNode }) => (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{tr(titleMap[view])}</h1>
        <p>{subtitles[view]}</p>
      </div>
      <div className="header-actions">{actions}</div>
    </div>
  );
  const Searchbar = ({
    placeholder = "Search records...",
    options = ["All", "Needs review", "Approved", "Draft"],
    allLabel,
  }: {
    placeholder?: string;
    options?: string[];
    allLabel?: string;
  }) => (
    <div className="toolbar">
      <div className="search">
        <Icon name="search" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
        />
      </div>
      <div className="select-wrap">
        <Icon name="filter" size={15} />
        <select
          value={filter === "All" && allLabel ? allLabel : filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {lang === "vi" ? viInterface[option] || option : option}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  const subtitles: Record<View, string> = {
    dashboard:
      lang === "vi"
        ? "Thứ Tư, 18 tháng 11, 2026 · Tổng quan hoạt động mẫu"
        : `${demoDateLabel} · Sample operations at a glance`,
    documents: "Review source documents for existing shipment records.",
    upload:
      "Add the shipment's documents to SO-1024. KodaFlow detects each type and files it automatically.",
    extraction: "Verify extracted fields against each original source.",
    crosscheck: "Review document sets matched to existing order records.",
    "crosscheck-detail":
      scenario === "Unmatched document set"
        ? "PL-1099 · SO-1099"
        : "SO-1024 · Customer A · 120 oak dining tables",
    approvals: "Shipping document sets submitted for independent review.",
    "approval-detail": "SO-1024 · Evidence, resolutions and review decision",
    notifications: "Updates from both business features in one place.",
    audit: "Trace sample actions, values, reasons and actors.",
    settings: "Choose your workspace language, appearance and alerts.",
    stock: "Physical and planned balances by material and unit.",
    requirements: "BOM-based material needs for confirmed production demand.",
    "requirement-detail":
      selectedRequirementOrder === "SO-26042"
        ? "SO-26042 · 20 chairs · Material needed 22 Nov 2026"
        : selectedRequirementOrder === "SO-26043"
          ? "SO-26043 · 10 cushions · Material needed 24 Nov 2026"
          : "SO-26041 · 40 oak tables · Material needed 20 Nov 2026",
    shortages: "Material gaps by order and required date.",
    priorities: "Reviewable planning order based on due date, risk and customer rules.",
    purchases: "Internal proposals for current material gaps.",
    "purchase-detail": "PP-26041 · MAT-OAK-PNL · Internal planning proposal",
    usage: "Actual input and nonrecoverable loss from sample work records.",
    wastage: "Approved parameters and evidence-based suggestions.",
    "wastage-review": "MAT-OAK-PNL · Suggested input-loss rate v2",
    requisitions: "Requests linked to existing work orders.",
    "requisition-detail": `${selectedRequisition.id} · ${selectedRequisition.workOrder} · ${selectedRequisition.purpose === "Combined handwritten slips" ? "combined from handwritten slips" : "10 oak tables"}`,
    readiness: "What-if check for leftover materials, capacity and MOQ.",
    report: "MAT-OAK-PNL · Sample period 14–17 Nov 2026",
  };
  const DashboardAccessIcon = ({ target }: { target: View }) =>
    canAccessView(target) ? (
      <Icon name="chevron" size={14} />
    ) : (
      <span className="locked-link-icon" title={accessTooltip(target)}>
        <Icon name="lock" size={14} />
      </span>
    );

  const Dashboard = () => (
    <>
      <PageHeader
        actions={
          <Button onClick={() => setModal("demo")} variant="secondary">
            Demo controls
          </Button>
        }
      />
      <div className="demo-banner">
        <span>
          <b>Demo • Sample data</b> · {lang === "vi" ? viInterface[scenario] || scenario : scenario}
        </span>
        <span>
          {lang === "vi"
            ? "Ngày dữ liệu 18 tháng 11, 2026 · SGT"
            : `Data date ${demoDataDateLabel} · SGT`}
        </span>
      </div>
      <div className="feature-grid">
        <Card
          className="feature-card"
          onClick={() =>
            navigate(
              !(sentToCrosscheck || approval === "approved") && canAccessView("upload")
                ? "upload"
                : "documents",
            )
          }
        >
          <div className="feature-icon">
            <Icon name="doc" size={22} />
          </div>
          <div>
            <span className="eyebrow">Main feature 1</span>
            <h2>AI Document Checking</h2>
            <p>
              {sentToCrosscheck || approval === "approved"
                ? dashboardDocLine
                : activeDocumentIds.length === 0
                  ? lang === "vi"
                    ? "SO-1024 đang chờ chứng từ lô hàng"
                    : "SO-1024 is waiting for its shipment documents"
                  : lang === "vi"
                    ? `SO-1024 có ${activeDocumentIds.length} chứng từ lô hàng cần đọc và kiểm tra`
                    : `SO-1024 has ${activeDocumentIds.length} shipment documents to read and check`}
            </p>
            <span className="text-link">{lang === "vi" ? "Mở" : "Open"}</span>
          </div>
          <DashboardAccessIcon target="documents" />
        </Card>
        <Card
          className="feature-card"
          onClick={() => navigate(canAccessView("requirements") ? "requirements" : "stock")}
        >
          <div className="feature-icon green">
            <Icon name="box" size={22} />
          </div>
          <div>
            <span className="eyebrow">Main feature 2</span>
            <h2>Material Planning</h2>
            <p>{lang === "vi" ? "SO-26041 thiếu gỗ sồi" : "SO-26041 oak shortage"}</p>
          </div>
          <DashboardAccessIcon target={canAccessView("requirements") ? "requirements" : "stock"} />
        </Card>
      </div>
      <div className="metric-grid">
        <Card>
          <div className="metric-top">
            <span>Documents to review</span>
            <Badge
              tone={
                approval === "approved"
                  ? "green"
                  : approval === "pending"
                    ? "amber"
                    : sentToCrosscheck && docOpen === 0
                      ? "green"
                      : "amber"
              }
            >
              {approval === "approved"
                ? "Approved"
                : approval === "pending"
                  ? "Pending approval"
                  : sentToCrosscheck
                    ? "Sent to cross-check"
                    : "Needs attention"}
            </Badge>
          </div>
          <strong>{approval === "approved" ? 0 : sentToCrosscheck ? docOpen : 1}</strong>
          <p>{dashboardDocLine}</p>
          <div className="progress">
            <i style={{ width: sentToCrosscheck || extractionConfirmed ? "100%" : "75%" }} />
          </div>
          <button
            className="text-link"
            title={!canAccessView("documents") ? accessTooltip("documents") : undefined}
            onClick={() => navigate("documents")}
          >
            Open <DashboardAccessIcon target="documents" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Approval queue</span>
            <Badge>{approval === "pending" ? "1 item" : "0 items"}</Badge>
          </div>
          <strong>
            {scenario === "Empty approval queue" ? 0 : approval === "pending" ? 1 : 0}
          </strong>
          <p>awaiting shipping review</p>
          <div className="mini-list">
            <span>Prepared by Grace</span>
            <span>Independent check by Mr Lim</span>
          </div>
          <button
            className="text-link"
            title={!canAccessView("approvals") ? accessTooltip("approvals") : undefined}
            onClick={() => navigate("approvals")}
          >
            View approvals <DashboardAccessIcon target="approvals" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Oak panel shortage</span>
            <Badge tone={gap ? "red" : "green"}>{gap ? "At risk" : "Covered"}</Badge>
          </div>
          <strong>
            {gap}
            <small> panels</small>
          </strong>
          <p>needed by 20 Nov</p>
          <div className="bar-label">
            <span>Available {available}</span>
            <span>Need {gross}</span>
          </div>
          <div className="progress">
            <i style={{ width: `${Math.min(100, (available / gross) * 100)}%` }} />
          </div>
          <button
            className="text-link"
            title={
              !canAccessView("requirement-detail") ? accessTooltip("requirement-detail") : undefined
            }
            onClick={() => navigate("requirement-detail")}
          >
            View requirement <DashboardAccessIcon target="requirement-detail" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Stock freshness</span>
            <Badge tone={scenario === "Stale stock" ? "amber" : "green"}>
              {scenario === "Stale stock" ? "Stale" : "Current"}
            </Badge>
          </div>
          <strong>
            3<small> materials</small>
          </strong>
          <p>tracked in their own units</p>
          <div className="mini-list">
            <span>Oak panels · {available} available</span>
            <span>Steel kits · 25 available</span>
          </div>
          <button
            className="text-link"
            title={!canAccessView("stock") ? accessTooltip("stock") : undefined}
            onClick={() => navigate("stock")}
          >
            Open stock <DashboardAccessIcon target="stock" />
          </button>
        </Card>
        <Card>
          <div className="metric-top">
            <span>Hours saved vs AI cost</span>
            <Badge>Demo figures</Badge>
          </div>
          <strong>
            {sentToCrosscheck ? "19.1" : "18.5"}
            <small> h saved</small>
          </strong>
          <p>
            {sentToCrosscheck
              ? "19.1 h saved this month · S$6.54 AI cost"
              : "18.5 h saved this month · S$6.40 AI cost"}
          </p>
          <div className="mini-list">
            <span>Demo figures</span>
            {sentToCrosscheck && (
              <span>SO-1024 · 42 s reading · 35 min saved · S$0.14 AI cost</span>
            )}
          </div>
        </Card>
      </div>
      <div className="dashboard-grid">
        <Card>
          <div className="section-head">
            <div>
              <h3>Planning priorities</h3>
              <p>Reviewable rules, not a guaranteed schedule</p>
            </div>
            <button
              className="text-link"
              title={!canAccessView("priorities") ? accessTooltip("priorities") : undefined}
              onClick={() => navigate("priorities")}
            >
              View all <DashboardAccessIcon target="priorities" />
            </button>
          </div>
          {[
            ["1", "SO-26041", "Oak tables", "20 Nov", "High material risk"],
            ["2", "SO-26042", "Steel chairs", "22 Nov", "Materials ready"],
            ["3", "SO-26043", "Cushions", "24 Nov", "Depends on incoming"],
          ].map((r) => (
            <div
              className="priority-row"
              key={r[1]}
              title={
                !canAccessView(r[1] === "SO-26041" ? "requirement-detail" : "requirements")
                  ? accessTooltip(r[1] === "SO-26041" ? "requirement-detail" : "requirements")
                  : undefined
              }
              onClick={() => navigate(r[1] === "SO-26041" ? "requirement-detail" : "requirements")}
            >
              <span className="rank">{r[0]}</span>
              <div>
                <b>
                  {r[1]} · {r[2]}
                </b>
                <small>
                  {r[3]} · {r[4]}
                </small>
              </div>
              <DashboardAccessIcon
                target={r[1] === "SO-26041" ? "requirement-detail" : "requirements"}
              />
            </div>
          ))}
        </Card>
        <Card>
          <div className="section-head">
            <div>
              <h3>Recent activity</h3>
              <p>Across both main features</p>
            </div>
            <button
              className="text-link"
              title={!canAccessView("audit") ? accessTooltip("audit") : undefined}
              onClick={() => navigate("audit")}
            >
              Audit log <DashboardAccessIcon target="audit" />
            </button>
          </div>
          {[...audits]
            .sort((a, b) => auditTimeValue(b.time) - auditTimeValue(a.time))
            .slice(0, 4)
            .map((a, i) => (
              <button
                className="activity activity-link"
                key={`${a.time}-${i}`}
                title={!canAccessView(a.view) ? accessTooltip(a.view) : undefined}
                onClick={() => navigate(a.view)}
              >
                <span
                  className={a.feature.startsWith("AI") ? "activity-dot amber" : "activity-dot"}
                />
                <div>
                  {a.action === "SO-1024 sent to cross-check" ? (
                    <>
                      <b>
                        {a.action} · {a.actor}
                      </b>
                      <p>{a.feature}</p>
                    </>
                  ) : (
                    <>
                      <b>{a.action}</b>
                      <p>
                        {a.object} · {a.actor}
                      </p>
                    </>
                  )}
                  <small>{a.time}</small>
                </div>
                <DashboardAccessIcon target={a.view} />
              </button>
            ))}
        </Card>
      </div>
    </>
  );

  const Documents = () => {
    const currentReviewStep = scenarioHasNoFiles
      ? 1
      : approval === "pending" || approval === "approved"
        ? 4
        : sentToCrosscheck
          ? 3
          : 2;
    const documentStatus = missingDocument
      ? "Missing document"
      : approval === "approved"
        ? "Approved"
        : approval === "pending"
          ? "Pending approval"
          : extractionConfirmed
            ? "Ready to cross-check"
            : "Under review";
    const matchesDocuments =
      (filter === "All" || filter === documentStatus) &&
      `SO-1024 Customer A CI-1024 PL-1024 BL-1024 DN-1024`
        .toLowerCase()
        .includes(search.toLowerCase());
    return (
      <>
        <PageHeader
          actions={
            role !== "Mr Lim" ? (
              <Button icon="upload" onClick={() => navigate("upload")}>
                Add documents
              </Button>
            ) : undefined
          }
        />
        <Searchbar
          placeholder="Search shipment, customer or document..."
          options={[
            "All",
            "Missing document",
            "Under review",
            "Ready to cross-check",
            "Pending approval",
            "Approved",
          ]}
        />
        <Card>
          {matchesDocuments ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Shipment / order</th>
                    <th>Customer</th>
                    <th>Documents</th>
                    <th>Review progress</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("extraction")}>
                    <td>
                      <b>SO-1024</b>
                      <small>120 × DT-OAK-180</small>
                    </td>
                    <td>Customer A</td>
                    <td>
                      {lang === "vi"
                        ? `Đã nhận ${activeDocumentIds.length} trên 4 tệp`
                        : `${activeDocumentIds.length} of 4 files received`}
                    </td>
                    <td>
                      <div className="inline-progress">
                        <i
                          style={{
                            width: scenarioHasNoFiles ? "0%" : extractionConfirmed ? "100%" : "75%",
                          }}
                        />
                      </div>
                      <small>
                        {scenarioHasNoFiles
                          ? "Not started"
                          : extractionConfirmed
                            ? "Extraction confirmed"
                            : "Fields to verify"}
                      </small>
                    </td>
                    <td>
                      <Badge
                        tone={
                          documentStatus === "Approved"
                            ? "green"
                            : documentStatus === "Missing document"
                              ? "red"
                              : documentStatus === "Under review"
                                ? "amber"
                                : "neutral"
                        }
                      >
                        {documentStatus}
                      </Badge>
                    </td>
                    <td>
                      <button className="icon-btn">
                        <Icon name="chevron" />
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No shipment records match"
              body="No shipment has this status and search combination."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </Card>
        {matchesDocuments && (
          <div className="detail-grid">
            <Card>
              <div className="section-head">
                <div>
                  <h3>SO-1024 document set</h3>
                  <p>AI-extracted fields are checked against each original document.</p>
                </div>
                <Badge>{activeDocumentIds.length} source documents</Badge>
              </div>
              {documents.map((d, i) => {
                const isMissing = !activeDocumentIds.includes(d.id);
                const needsCheck = (documentSamples[d.id]?.fields || []).some(
                  (field) =>
                    field.present !== false &&
                    fieldConfidence(d.id, field) === "Review" &&
                    !extractionState[d.id]?.[field.key]?.confirmed,
                );
                return (
                  <div
                    className="doc-row"
                    key={d.id}
                    onClick={() => {
                      if (isMissing) return;
                      const firstField =
                        documentSamples[d.id].fields.find((field) => field.present !== false) ||
                        documentSamples[d.id].fields[0];
                      setSelectedDocument(d.id);
                      setSelectedExtractionField(firstField.key);
                      setExtractionEditValue(extractionState[d.id][firstField.key].value);
                      navigate("extraction");
                    }}
                  >
                    <div className="file-icon">
                      {(shipmentFileNames[d.id] || "x.pdf").split(".").pop()!.toUpperCase()}
                    </div>
                    <div>
                      <b>{d.id}</b>
                      <p>{d.type}</p>
                    </div>
                    <span>
                      {isMissing ? (
                        <Badge tone="red">Missing</Badge>
                      ) : (
                        <Badge tone={needsCheck ? "amber" : "green"}>
                          {needsCheck ? "Needs check" : "Confirmed"}
                        </Badge>
                      )}
                    </span>
                    <Icon name="chevron" size={16} />
                  </div>
                );
              })}
            </Card>
            <Card>
              <h3>Review progress</h3>
              <div className="steps">
                <div className={`step ${currentReviewStep === 1 ? "active" : ""}`}>
                  <i>1</i>
                  <div>
                    <b>Documents received</b>
                    <p>
                      {scenarioHasNoFiles
                        ? lang === "vi"
                          ? "Đã nhận 0 trên 4 tệp"
                          : "0 of 4 files received"
                        : missingDocument
                          ? `${missingDocument.id} missing`
                          : "Four source files available"}
                    </p>
                  </div>
                </div>
                <div className={`step ${currentReviewStep === 2 ? "active" : ""}`}>
                  <i>2</i>
                  <div>
                    <b>Extraction review</b>
                    <p>
                      {scenarioHasNoFiles
                        ? "Not started"
                        : extractionConfirmed
                          ? "Required fields confirmed"
                          : "Uncertain fields need verification"}
                    </p>
                  </div>
                </div>
                <div className={`step ${currentReviewStep === 3 ? "active" : ""}`}>
                  <i>3</i>
                  <div>
                    <b>Cross-check</b>
                    <p>
                      {scenarioHasNoFiles
                        ? "Not started"
                        : sentToCrosscheck
                          ? "Ready for cross-check"
                          : "Next after extraction review"}
                    </p>
                  </div>
                </div>
                <div className={`step ${currentReviewStep === 4 ? "active" : ""}`}>
                  <i>4</i>
                  <div>
                    <b>Department approval</b>
                    <p>{scenarioHasNoFiles ? "Not started" : "Shipping department decision"}</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </>
    );
  };

  const Upload = () => {
    const unsupported = scenario === "Unsupported file" || scenario === "Unsupported file type";
    const oversized = scenario === "File too big" || scenario === "File over 10 MB";
    const blurry = scenario === "Unreadable scan" || scenario === "Scan too blurry to read";
    const availableDocuments = documents.filter((document) =>
      activeDocumentIds.includes(document.id),
    );
    const missingUploadDocuments = documents.filter(
      (document) => !activeDocumentIds.includes(document.id),
    );
    const otherMissingUploadDocuments = missingUploadDocuments.filter(
      (document) => document.id !== "CI-1024",
    );
    const unsupportedBlocked =
      unsupported &&
      selectedUploadDocumentIds.includes("CI-1024") &&
      !resolvedUploadErrors["CI-1024"];
    const blurryBlocked =
      blurry && selectedUploadDocumentIds.includes("BL-1024") && !resolvedUploadErrors["BL-1024"];
    const oversizedBlocked =
      oversized &&
      selectedUploadDocumentIds.includes("BL-1024") &&
      !resolvedUploadErrors["oversized-scan"];
    const duplicateBlocked = duplicateUpload;
    const hasBlockingFileError =
      scenarioHasNoFiles ||
      availableDocuments.length === 0 ||
      unsupportedBlocked ||
      blurryBlocked ||
      oversizedBlocked ||
      duplicateBlocked;
    const displayDocuments = availableDocuments.filter(
      (document) => !(oversizedBlocked && document.id === "BL-1024"),
    );
    const billOfLadingMissing = !availableDocuments.some(
      (document) => documentTypes[document.id] === "Bill of lading",
    );
    const readingLabel = (documentId: string) => {
      if (readingPhase === 0) return "Detecting type";
      if (readingPhase === 1) return "Extracting fields";
      return documentId === "DN-1024" ? "Translating Vietnamese" : "Finishing extraction";
    };
    const addScenarioFiles = (files?: FileList | null) => {
      setScenarioFilesAdded(true);
      setSelectedUploadDocumentIds(documents.map((document) => document.id));
      if (
        files &&
        [...files].some((file) => /CI-1024/i.test(file.name)) &&
        selectedUploadDocumentIds.includes("CI-1024")
      ) {
        setDuplicateUpload(true);
      }
      success("Shipment files added");
    };
    const readingButtonLabel =
      uploadStatus !== "processing"
        ? "Read documents"
        : readingPhase < 2
          ? lang === "vi"
            ? `Đang đọc ${availableDocuments.length} chứng từ…`
            : `Reading ${availableDocuments.length} documents…`
          : lang === "vi"
            ? "Đang dịch phiếu giao hàng tiếng Việt…"
            : "Translating Vietnamese delivery note…";
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("documents")}>
              Cancel
            </Button>
          }
        />
        <div className="tabs">
          <button className="active">Sample files</button>
          <button
            onClick={() => success("Phone-photo sample selected; camera access is not required")}
          >
            Phone photo
          </button>
        </div>
        <div className="upload-layout">
          <Card>
            <div
              className="dropzone"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                addScenarioFiles(event.dataTransfer.files);
              }}
            >
              <div className="upload-icon">
                <Icon name="upload" size={26} />
              </div>
              <h3>Drag and drop shipment documents</h3>
              <p>PDF, Excel, JPG/PNG scans · up to 10 MB each</p>
              <div className="button-row">
                <label className="btn ghost file-label">
                  Browse files
                  <input
                    ref={uploadInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.xlsx,.xls,.jpg,.jpeg,.png"
                    onChange={(event) => addScenarioFiles(event.target.files)}
                  />
                </label>
              </div>
            </div>
            <div className="file-list">
              {scenarioHasNoFiles || availableDocuments.length === 0 ? (
                <Empty
                  title="No documents yet"
                  body="Add the shipment's invoice, packing list, bill of lading and delivery note."
                  icon="upload"
                  action={
                    <Button variant="secondary" onClick={() => addScenarioFiles()}>
                      Browse files
                    </Button>
                  }
                />
              ) : (
                displayDocuments.map((d) => {
                  const fileError =
                    unsupportedBlocked && d.id === "CI-1024"
                      ? "This file type isn't supported. Upload PDF, Excel or an image."
                      : blurryBlocked && d.id === "BL-1024"
                        ? "BL-1024 is too blurry to read. Upload a clearer scan or enter the fields by hand."
                        : "";
                  const fileName =
                    unsupportedBlocked && d.id === "CI-1024"
                      ? "CI-1024.zip"
                      : shipmentFileNames[d.id];
                  const extension = fileName.split(".").pop() || "";
                  const reviewConfidence = documentSamples[d.id].fields.some(
                    (field) =>
                      field.present !== false &&
                      fieldConfidence(d.id, field) === "Review" &&
                      !extractionState[d.id][field.key]?.confirmed,
                  );
                  return (
                    <div className="upload-file" key={d.id}>
                      <div className="file-icon">{extension.toUpperCase()}</div>
                      <div className="upload-file-details">
                        <b>{fileName}</b>
                        {fileError ? (
                          <p className="file-error">{fileError}</p>
                        ) : uploadStatus === "processing" ? (
                          <p className="reading-status">
                            <span className="reading-spinner" />
                            {readingLabel(d.id)}
                          </p>
                        ) : (
                          <select
                            className="document-type-select"
                            aria-label={`${d.id} document type`}
                            value={documentTypes[d.id]}
                            onChange={(event) => {
                              setDocumentTypes((current) => ({
                                ...current,
                                [d.id]: event.target.value,
                              }));
                              success(`${d.id} document type updated`);
                            }}
                          >
                            {detectedDocumentTypes.map((type) => (
                              <option key={type} value={type}>
                                {lang === "vi" ? viInterface[type] || type : type}
                              </option>
                            ))}
                          </select>
                        )}
                        {!fileError && uploadStatus !== "processing" && (
                          <small className="upload-file-meta">
                            {lang === "vi"
                              ? `Được lưu trong SO-1024 · ${
                                  reviewConfidence ? "Cần rà soát" : "Độ tin cậy cao"
                                }${
                                  d.id === "DN-1024"
                                    ? " · Bản quét viết tay"
                                    : d.id === "BL-1024"
                                      ? " · Đã quét"
                                      : ""
                                }`
                              : `Filed under SO-1024 · ${
                                  reviewConfidence ? "Review" : "High"
                                } confidence${
                                  d.id === "DN-1024"
                                    ? " · Scanned handwritten"
                                    : d.id === "BL-1024"
                                      ? " · Scanned"
                                      : ""
                                }`}
                          </small>
                        )}
                      </div>
                      {fileError ? (
                        blurryBlocked && d.id === "BL-1024" ? (
                          <div className="button-row">
                            <Button
                              variant="secondary"
                              onClick={() =>
                                setResolvedUploadErrors((current) => ({
                                  ...current,
                                  "BL-1024": true,
                                }))
                              }
                            >
                              Upload clearer scan
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() => {
                                setResolvedUploadErrors((current) => ({
                                  ...current,
                                  "BL-1024": true,
                                }));
                                setExtractionState((current) => ({
                                  ...current,
                                  "BL-1024": Object.fromEntries(
                                    Object.entries(current["BL-1024"]).map(([key, state]) => [
                                      key,
                                      { ...state, confirmed: false },
                                    ]),
                                  ),
                                }));
                                setSelectedDocument("BL-1024");
                                setSelectedExtractionField("documentNo");
                                setExtractionEditValue(extractionState["BL-1024"].documentNo.value);
                                navigate("extraction");
                              }}
                            >
                              Enter by hand
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="secondary"
                            onClick={() =>
                              setSelectedUploadDocumentIds((current) =>
                                current.filter((documentId) => documentId !== d.id),
                              )
                            }
                          >
                            Remove file
                          </Button>
                        )
                      ) : uploadStatus === "done" ? (
                        <Badge tone="green">Read</Badge>
                      ) : (
                        <Badge tone={reviewConfidence ? "amber" : "green"}>
                          {uploadStatus === "processing"
                            ? "Processing"
                            : reviewConfidence
                              ? "Review"
                              : "High"}
                          {uploadStatus !== "processing" &&
                            ` · ${documentConfidencePercent(d.id)}%`}
                        </Badge>
                      )}
                      <button
                        className="icon-btn"
                        aria-label={`Remove ${d.id}`}
                        disabled={uploadStatus === "processing"}
                        onClick={() => {
                          setSelectedUploadDocumentIds((current) =>
                            current.filter((documentId) => documentId !== d.id),
                          );
                          success(`${d.id} removed from this selection`);
                        }}
                      >
                        <Icon name="close" />
                      </button>
                    </div>
                  );
                })
              )}
              {oversizedBlocked && (
                <div className="upload-file file-error-row">
                  <div className="file-icon">PDF</div>
                  <div>
                    <b>BL-1024-scan.pdf · 14 MB</b>
                    <p className="file-error">
                      This file is over 10 MB. Compress it or upload a smaller scan.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setResolvedUploadErrors((current) => ({
                        ...current,
                        "oversized-scan": true,
                      }));
                      setSelectedUploadDocumentIds((current) =>
                        current.filter((documentId) => documentId !== "BL-1024"),
                      );
                      success("BL-1024-scan.pdf removed from this selection");
                    }}
                  >
                    Remove
                  </Button>
                  <Badge tone="red">File too big</Badge>
                </div>
              )}
              {duplicateUpload && (
                <div className="upload-file duplicate-upload-row">
                  <div className="file-icon">XLSX</div>
                  <div>
                    <b>CI-1024-copy.xlsx</b>
                    <p>CI-1024 is already filed under SO-1024. Replace it or remove this copy?</p>
                  </div>
                  <div className="button-row">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setDuplicateUpload(false);
                        success("Duplicate copy replaced the existing CI-1024");
                      }}
                    >
                      Replace
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setDuplicateUpload(false);
                        success("Duplicate copy removed");
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                  <Badge tone="amber">Duplicate</Badge>
                </div>
              )}
              {commercialInvoiceMissing && (
                <div className="alert error upload-required-notice">
                  <Icon name="alert" size={17} />
                  <div>
                    <b>
                      Commercial invoice missing. KodaFlow needs the invoice to check this shipment.
                    </b>
                  </div>
                  <Button variant="secondary" onClick={() => uploadInputRef.current?.click()}>
                    Add invoice
                  </Button>
                </div>
              )}
              {(availableDocuments.length === 0 || otherMissingUploadDocuments.length > 0) && (
                <div className="upload-notice">
                  <Icon name="alert" size={17} />
                  <span>
                    {availableDocuments.length === 0
                      ? lang === "vi"
                        ? viInterface[
                            "No documents added yet. Add the commercial invoice, packing list, bill of lading and delivery note."
                          ]
                        : "No documents added yet. Add the commercial invoice, packing list, bill of lading and delivery note."
                      : lang === "vi"
                        ? `Chứng từ còn thiếu: ${otherMissingUploadDocuments
                            .map(
                              (document) =>
                                `${viInterface[document.type] || document.type} ${document.id}`,
                            )
                            .join(", ")}.`
                        : `Missing documents: ${otherMissingUploadDocuments
                            .map((document) => `${document.type} ${document.id}`)
                            .join(", ")}.`}
                  </span>
                </div>
              )}
            </div>
          </Card>
          <Card className="aside-card">
            <h3>What happens next</h3>
            <ul className="check-list">
              <li>
                <Icon name="check" /> Read fields from each source
              </li>
              <li>
                <Icon name="check" /> Verify uncertain extraction
              </li>
              <li>
                <Icon name="check" /> Send confirmed extraction to Cross-check
              </li>
            </ul>
            <div className="info-box">
              <b>Simulated processing</b>
              <p>No files leave this prototype. Nothing is sent to an ERP or mailbox.</p>
            </div>
            <Button
              disabled={hasBlockingFileError || uploadStatus === "processing"}
              onClick={() => {
                setUploadStatus("processing");
                setReadingPhase(0);
                window.setTimeout(() => setReadingPhase(1), 650);
                window.setTimeout(() => setReadingPhase(2), 1300);
                setTimeout(() => {
                  setUploadStatus("done");
                  setReadingSummaryVisible(true);
                  const firstDocument = availableDocuments[0];
                  const firstField =
                    documentSamples[firstDocument.id].fields.find(
                      (field) => field.present !== false && field.confidence === "Review",
                    ) ||
                    documentSamples[firstDocument.id].fields.find(
                      (field) => field.present !== false,
                    )!;
                  setSelectedDocument(firstDocument.id);
                  setSelectedExtractionField(firstField.key);
                  setExtractionEditValue(extractionState[firstDocument.id][firstField.key].value);
                  navigate("extraction");
                  success(
                    billOfLadingMissing
                      ? `${availableDocuments.length} documents read; bill of lading is still missing`
                      : `${availableDocuments.length} documents read successfully`,
                  );
                }, 2000);
              }}
            >
              {readingButtonLabel}
            </Button>
            {hasBlockingFileError && (
              <small className="validation">
                {availableDocuments.length === 0
                  ? "Add at least one document to read."
                  : "Replace or remove files with errors before reading."}
              </small>
            )}
          </Card>
        </div>
      </>
    );
  };

  const Extraction = () => {
    const sample = documentSamples[selectedDocument];
    const states = extractionState[selectedDocument];
    const presentFields = sample.fields.filter((field) => field.present !== false);
    const confirmedCount = presentFields.filter((field) => states[field.key]?.confirmed).length;
    const pendingFields = presentFields.filter((field) => !states[field.key]?.confirmed);
    const selectedField =
      sample.fields.find((field) => field.key === selectedExtractionField) || sample.fields[0];
    const selectedState = states[selectedField.key];
    const selectedFieldIsDate = extractionDateLabels.has(selectedField.label);
    const extractionDateInvalid =
      selectedFieldIsDate && !isValidExtractionDate(extractionEditValue.trim());
    const pendingHighConfidenceFields = Object.entries(documentSamples).flatMap(
      ([documentId, document]) =>
        activeDocumentIds.includes(documentId)
          ? document.fields
              .filter(
                (field) =>
                  field.present !== false &&
                  fieldConfidence(documentId, field) === "High" &&
                  !extractionState[documentId]?.[field.key]?.confirmed,
              )
              .map((field) => ({ documentId, field }))
          : [],
    );
    const pendingReviewCount = Object.entries(documentSamples).reduce(
      (count, [documentId, document]) =>
        count +
        (activeDocumentIds.includes(documentId)
          ? document.fields.filter(
              (field) =>
                field.present !== false &&
                fieldConfidence(documentId, field) === "Review" &&
                !extractionState[documentId]?.[field.key]?.confirmed,
            ).length
          : 0),
      0,
    );
    const missingRequired = Object.entries(documentSamples).flatMap(([documentId, document]) =>
      activeDocumentIds.includes(documentId)
        ? document.fields.filter(
            (field) =>
              field.required &&
              field.present !== false &&
              !extractionState[documentId]?.[field.key]?.value.trim(),
          )
        : [],
    );
    const chooseField = (field: ExtractionField) => {
      setSelectedExtractionField(field.key);
      setExtractionEditValue(states[field.key]?.value || "");
      setExtractionEditReason("");
    };
    const switchDocument = (documentId: string) => {
      const document = documentSamples[documentId];
      const nextField =
        document.fields.find(
          (field) =>
            field.present !== false && !extractionState[documentId]?.[field.key]?.confirmed,
        ) ||
        document.fields.find((field) => field.present !== false) ||
        document.fields[0];
      setSelectedDocument(documentId);
      setSelectedExtractionField(nextField.key);
      setExtractionEditValue(extractionState[documentId]?.[nextField.key]?.value || "");
      setExtractionEditReason("");
    };
    const saveExtractionEdit = () => {
      if (!extractionEditValue.trim() || !extractionEditReason.trim() || extractionDateInvalid) {
        success("A corrected value and modification reason are required.");
        return;
      }
      const previous = states[selectedField.key];
      setExtractionState((current) => ({
        ...current,
        [selectedDocument]: {
          ...current[selectedDocument],
          [selectedField.key]: {
            ...previous,
            value: extractionEditValue.trim(),
            confirmed: true,
            modified: extractionEditValue.trim() !== previous.original,
            reason: extractionEditReason.trim(),
            actor: role,
            time: "18 Nov 2026 · 10:24 SGT",
          },
        },
      }));
      log(
        `Corrected extracted ${selectedField.label.toLowerCase()}`,
        selectedDocument,
        "AI Document Checking",
        "extraction",
        {
          original: previous.original,
          effective: extractionEditValue.trim(),
          reason: extractionEditReason.trim(),
        },
      );
      setExtractionEditReason("");
      success(`${selectedField.label} saved with its modification reason`);
    };
    const confirmHighConfidenceFields = () => {
      const confirmedFieldCount = pendingHighConfidenceFields.length;
      setExtractionState((current) =>
        Object.fromEntries(
          Object.entries(current).map(([documentId, documentStates]) => [
            documentId,
            activeDocumentIds.includes(documentId)
              ? Object.fromEntries(
                  Object.entries(documentStates).map(([key, state]) => {
                    const field = documentSamples[documentId].fields.find(
                      (candidate) => candidate.key === key,
                    );
                    return [
                      key,
                      field &&
                      field.present !== false &&
                      fieldConfidence(documentId, field) === "High" &&
                      !state.confirmed
                        ? {
                            ...state,
                            confirmed: true,
                            actor: role,
                            time: "18 Nov 2026 · 10:24 SGT",
                            reason: "High-confidence extraction confirmed in bulk",
                          }
                        : state,
                    ];
                  }),
                )
              : documentStates,
          ]),
        ),
      );
      log(
        `Confirmed ${confirmedFieldCount} high-confidence fields`,
        "SO-1024",
        "AI Document Checking",
        "extraction",
        {
          effective: `${confirmedFieldCount} fields confirmed`,
          reason: `${pendingReviewCount} review-confidence fields left for manual checking`,
        },
      );
      success(
        `${confirmedFieldCount} fields confirmed. ${pendingReviewCount} ${pendingReviewCount === 1 ? "needs" : "need"} your check.`,
      );
    };
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("documents")}>
              Back to shipment
            </Button>
          }
        />
        {readingSummaryVisible && (
          <Card className="reading-summary-card">
            <div>
              <span className="eyebrow">Reading summary</span>
              <b>
                {lang === "vi"
                  ? `Đã đọc ${activeDocumentIds.length} chứng từ trong 42 giây · Chi phí AI S$0,14 · tiết kiệm khoảng 35 phút nhập liệu thủ công`
                  : `${activeDocumentIds.length} documents read in 42 s · AI cost S$0.14 · about 35 min of manual typing saved`}
              </b>
            </div>
            <Badge tone="green">AI extraction complete</Badge>
          </Card>
        )}
        <div className="review-tabs">
          {documents
            .filter((document) => activeDocumentIds.includes(document.id))
            .map((document) => {
              const documentFields = documentSamples[document.id].fields.filter(
                (field) => field.present !== false,
              );
              const documentConfirmedCount = documentFields.filter(
                (field) => extractionState[document.id]?.[field.key]?.confirmed,
              ).length;
              const hasPending = documentFields.some(
                (field) => !extractionState[document.id]?.[field.key]?.confirmed,
              );
              return (
                <button
                  className={selectedDocument === document.id ? "active" : ""}
                  onClick={() => switchDocument(document.id)}
                  key={document.id}
                >
                  <span className="review-tab-label">{document.id}</span>
                  <span className="review-tab-count">
                    {documentConfirmedCount}/{documentFields.length} {tr("Confirmed").toLowerCase()}
                  </span>
                  {hasPending && <span className="review-tab-dot" />}
                </button>
              );
            })}
        </div>
        <div className="extraction-grid">
          <Card className="source-view">
            <div className="source-head">
              <div>
                <b>{selectedDocument}</b>
                <p>
                  {documents.find((document) => document.id === selectedDocument)?.type} ·{" "}
                  {lang === "vi" ? "Nguồn gốc" : "Original source"}
                </p>
              </div>
              {selectedDocument === "DN-1024" ? (
                <div className="source-toggle">
                  <button
                    className={dnTranslationMode === "original" ? "active" : ""}
                    onClick={() => setDnTranslationMode("original")}
                  >
                    Original
                  </button>
                  <button
                    className={dnTranslationMode === "translated" ? "active" : ""}
                    onClick={() => setDnTranslationMode("translated")}
                  >
                    English translation
                  </button>
                </div>
              ) : (
                <Badge>{sample.language}</Badge>
              )}
            </div>
            <div
              className={`paper ${
                selectedDocument === "DN-1024" && dnTranslationMode === "original"
                  ? "handwritten-note"
                  : ""
              }`}
            >
              <div className="paper-brand">
                KODA <span>FURNITURE</span>
              </div>
              <h3>
                {selectedDocument === "DN-1024" && dnTranslationMode === "translated"
                  ? "DELIVERY NOTE (translated)"
                  : sample.title}
              </h3>
              {sample.fields.map((field) => (
                <div
                  className={`source-line ${selectedField.key === field.key ? "highlight" : ""} ${
                    field.present === false ? "source-absent" : ""
                  }`}
                  key={field.key}
                  onClick={() => chooseField(field)}
                >
                  <span>
                    {selectedDocument === "DN-1024" && dnTranslationMode === "translated"
                      ? field.label
                      : field.sourceLabel}
                  </span>
                  <b>
                    {field.present === false
                      ? "Not present in source"
                      : selectedDocument === "DN-1024" &&
                          dnTranslationMode === "translated" &&
                          field.key === "description"
                        ? "Oak dining table 180 cm"
                        : selectedDocument === "DN-1024" &&
                            dnTranslationMode === "translated" &&
                            field.key === "unit"
                          ? "tables"
                          : field.original}
                  </b>
                </div>
              ))}
              {selectedDocument === "DN-1024" && dnTranslationMode === "original" && (
                <div className="translation">
                  <b>{lang === "vi" ? "Bản gốc tiếng Việt" : "Vietnamese original"}</b>
                  <p>
                    {lang === "vi"
                      ? "Chọn “Bản dịch tiếng Anh” để xem bản đọc tiếng Anh. Các giá trị gốc được giữ nguyên."
                      : "Select “English translation” to view an English reading. Original values are preserved."}
                  </p>
                </div>
              )}
            </div>
          </Card>
          <Card>
            <div className="section-head">
              <div>
                <h3>Extracted fields</h3>
                <p>Values below come from this document, not from the order reference.</p>
              </div>
              <span className="counter">
                {lang === "vi"
                  ? `${confirmedCount}/${presentFields.length} đã xác nhận`
                  : `${confirmedCount}/${presentFields.length} confirmed`}
              </span>
            </div>
            {role !== "Mr Lim" && (
              <Button
                variant="secondary"
                disabled={pendingHighConfidenceFields.length === 0}
                title={
                  pendingHighConfidenceFields.length === 0
                    ? lang === "vi"
                      ? viInterface["All high-confidence fields are confirmed"]
                      : "All high-confidence fields are confirmed"
                    : undefined
                }
                onClick={confirmHighConfidenceFields}
              >
                <Icon name="check" size={15} />
                Confirm all high-confidence fields
              </Button>
            )}
            <div className="field-list extraction-field-list">
              {sample.fields.map((field) => {
                const state = states[field.key];
                const absent = field.present === false;
                const confidence = fieldConfidence(selectedDocument, field);
                const reviewReason = fieldReviewReason(selectedDocument, field);
                const dnEnglishValue =
                  field.key === "description" && state.value === field.original
                    ? "Oak dining table 180 cm"
                    : field.key === "unit" && state.value === field.original
                      ? "tables"
                      : state.value;
                return (
                  <button
                    className={`extracted-field ${selectedField.key === field.key ? "active" : ""}`}
                    key={field.key}
                    onClick={() => chooseField(field)}
                  >
                    <div>
                      {selectedDocument === "DN-1024" && (
                        <small className="dn-original-field" data-preserve-language>
                          {field.sourceLabel}: {field.present === false ? "N/A" : field.original}
                        </small>
                      )}
                      <span>
                        {selectedDocument === "DN-1024" ? (
                          <span data-preserve-language>{field.label}</span>
                        ) : (
                          field.label
                        )}{" "}
                        {field.required && <em>Required</em>}
                      </span>
                      <b data-preserve-language={selectedDocument === "DN-1024" || undefined}>
                        {absent
                          ? "N/A"
                          : selectedDocument === "DN-1024"
                            ? dnEnglishValue
                            : state.value}
                      </b>
                      {!absent && confidence === "Review" && reviewReason && (
                        <small className="review-reason">
                          {lang === "vi" ? viInterface[reviewReason] || reviewReason : reviewReason}
                        </small>
                      )}
                      <small>
                        {absent
                          ? "Not present in source · does not block review"
                          : state.modified
                            ? lang === "vi"
                              ? `Trích xuất ban đầu: “${state.original}” · được sửa bởi ${state.actor}`
                              : `Original extraction: “${state.original}” · edited by ${state.actor}`
                            : lang === "vi"
                              ? `${
                                  confidence === "Review" ? "Cần rà soát" : "Độ tin cậy cao"
                                } · ${confidencePercent(selectedDocument, field)}% · Nguồn: ${viInterface[field.sourceLabel] || field.sourceLabel}`
                              : `${confidence} confidence · ${confidencePercent(selectedDocument, field)}% · Source: ${field.sourceLabel} row`}
                      </small>
                    </div>
                    {absent ? (
                      <Badge>Not applicable</Badge>
                    ) : state.confirmed ? (
                      <Badge tone="green">{state.modified ? "Corrected" : "Confirmed"}</Badge>
                    ) : confidence === "High" ? (
                      <Badge>To confirm</Badge>
                    ) : (
                      <Badge tone="amber">Verify extraction</Badge>
                    )}
                  </button>
                );
              })}
            </div>
            {selectedField.present === false ? (
              <div className="info-box extraction-editor">
                <b>{selectedField.label} is not present in this source</b>
                <p>No value or confirmation task is generated, and it does not block submission.</p>
              </div>
            ) : (
              <div className="extraction-editor">
                <div className="section-head">
                  <div>
                    <h3>Review selected field</h3>
                    <p>
                      {lang === "vi"
                        ? `Vị trí nguồn: ${
                            viInterface[selectedField.sourceLabel] || selectedField.sourceLabel
                          } · giá trị gốc “${selectedState.original}”`
                        : `Source location: ${selectedField.sourceLabel} · original “${selectedState.original}”`}
                    </p>
                  </div>
                  {role !== "Mr Lim" && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setExtractionEditValue(selectedState.value);
                        requestAnimationFrame(() => {
                          document
                            .querySelector(".source-view")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        });
                        success(`${selectedDocument} · ${selectedField.label} highlighted`);
                      }}
                    >
                      <Icon name="eye" size={15} /> View source
                    </Button>
                  )}
                </div>
                {!selectedState.confirmed && role !== "Mr Lim" && (
                  <div className="verify-box">
                    <h4>
                      {lang === "vi"
                        ? `Xác minh ${
                            viInterface[selectedField.label]?.toLowerCase() ||
                            selectedField.label.toLowerCase()
                          } từ bản gốc`
                        : `Verify ${selectedField.label.toLowerCase()} from original`}
                    </h4>
                    <p>
                      Confirm only that the extraction accurately reflects this source document.
                    </p>
                    <Button
                      onClick={() => {
                        setExtractionState((current) => ({
                          ...current,
                          [selectedDocument]: {
                            ...current[selectedDocument],
                            [selectedField.key]: {
                              ...current[selectedDocument][selectedField.key],
                              confirmed: true,
                              actor: role,
                              time: "18 Nov 2026 · 10:24 SGT",
                              reason: "Confirmed against original source",
                            },
                          },
                        }));
                        log(
                          `Verified ${selectedField.label.toLowerCase()} extraction`,
                          selectedDocument,
                          "AI Document Checking",
                          "extraction",
                          {
                            original: selectedState.original,
                            effective: selectedState.value,
                            reason: "Confirmed against original source",
                          },
                        );
                        success(`${selectedField.label} verified for ${selectedDocument}`);
                      }}
                    >
                      Confirm from original
                    </Button>
                  </div>
                )}
                {role !== "Mr Lim" && (
                  <div className="edit-extraction">
                    <Field label="Extracted value">
                      <>
                        <input
                          value={extractionEditValue}
                          aria-invalid={extractionDateInvalid}
                          onChange={(event) => setExtractionEditValue(event.target.value)}
                        />
                        {extractionDateInvalid && (
                          <small className="validation extraction-date-validation">
                            Enter a real date in DD/MM/YYYY format, for example 18/11/2026.
                          </small>
                        )}
                      </>
                    </Field>
                    <Field
                      label="Modification reason"
                      hint="Required only when correcting an AI reading. Document comparisons happen in Cross-check."
                    >
                      <textarea
                        value={extractionEditReason}
                        onChange={(event) => setExtractionEditReason(event.target.value)}
                        placeholder="Describe the extraction reading error…"
                      />
                    </Field>
                    <Button
                      variant="secondary"
                      disabled={
                        !extractionEditValue.trim() ||
                        !extractionEditReason.trim() ||
                        extractionDateInvalid
                      }
                      onClick={saveExtractionEdit}
                    >
                      Save extraction correction
                    </Button>
                    {selectedState.modified && (
                      <small className="edit-history">
                        {lang === "vi" ? "Thay đổi gần nhất" : "Last change"}:{" "}
                        {selectedState.original} → {selectedState.value} · {selectedState.reason} ·{" "}
                        {selectedState.actor} · {selectedState.time}
                      </small>
                    )}
                  </div>
                )}
              </div>
            )}
            {pendingFields.length === 0 && (
              <div className="success-box">
                <Icon name="check" />
                <div>
                  <b>This document has no pending extraction checks</b>
                  <p>All extracted fields in this document have been confirmed.</p>
                </div>
              </div>
            )}
            {missingRequired.length > 0 && (
              <div className="alert error">
                <Icon name="alert" />
                <div>
                  <b>Required source data is missing</b>
                  <p>Restore or correct the required field before sending to cross-check.</p>
                </div>
              </div>
            )}
            {!extractionConfirmed && extractionBlockers[0] && (
              <div className="handoff-blocker">
                <Icon name="alert" size={16} />
                <div>
                  <b>Shipment handoff blocked</b>
                  <p>
                    {lang === "vi"
                      ? `${selectedDocument} đã xác nhận ${confirmedCount}/${presentFields.length}, nhưng ${extractionBlockers[0].documentId} vẫn cần ${(
                          viInterface[extractionBlockers[0].field.label] ||
                          extractionBlockers[0].field.label
                        ).toLowerCase()}.`
                      : `${selectedDocument} is ${confirmedCount}/${presentFields.length} confirmed, but ${extractionBlockers[0].documentId} still needs ${extractionBlockers[0].field.label}.`}
                  </p>
                </div>
                {role !== "Mr Lim" && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const blocker = extractionBlockers[0];
                      setSelectedDocument(blocker.documentId);
                      setSelectedExtractionField(blocker.field.key);
                      setExtractionEditValue(
                        extractionState[blocker.documentId][blocker.field.key].value,
                      );
                      setExtractionEditReason("");
                      requestAnimationFrame(() =>
                        document
                          .querySelector(".source-view")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                      );
                    }}
                  >
                    Review {extractionBlockers[0].documentId}
                  </Button>
                )}
              </div>
            )}
            {role !== "Mr Lim" && (
              <>
                <Button
                  disabled={
                    !extractionConfirmed || missingRequired.length > 0 || commercialInvoiceMissing
                  }
                  onClick={() => {
                    const missingBillOfLading = !hasAllDocuments;
                    setSentToCrosscheck(true);
                    if (missingBillOfLading) {
                      setClarifications((current) => ({
                        ...current,
                        "missing-bl": "Bill of lading missing",
                      }));
                    }
                    log(
                      "SO-1024 sent to cross-check",
                      "SO-1024",
                      "AI Document Checking",
                      "crosscheck-detail",
                    );
                    notify(
                      missingBillOfLading
                        ? "SO-1024 sent with 1 missing document"
                        : "SO-1024 is ready for cross-check",
                      "SO-1024",
                      "AI Document Checking",
                      "crosscheck-detail",
                    );
                    navigate("crosscheck-detail");
                    success(
                      missingBillOfLading
                        ? "Sent with 1 missing document"
                        : "SO-1024 sent to cross-check. Mr Lim has been notified.",
                    );
                  }}
                >
                  Confirm and send to cross-check
                </Button>
                {commercialInvoiceMissing && (
                  <div className="alert error missing-invoice-handoff">
                    <Icon name="alert" size={17} />
                    <div>
                      <b>Add the commercial invoice before sending SO-1024 to cross-check.</b>
                    </div>
                    <Button variant="secondary" onClick={() => navigate("upload")}>
                      Add invoice
                    </Button>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      </>
    );
  };

  const CrosscheckQueue = () => {
    const crosscheckStatus = !hasMatchedOrder
      ? scenario === "Unmatched document set"
        ? "No matching order"
        : "Unmatched"
      : approval === "approved"
        ? "Approved"
        : approval === "pending"
          ? "Pending approval"
          : shipmentReady
            ? "Ready to submit"
            : "Under review";
    const matchesCrosscheck =
      (filter === "All" || filter === crosscheckStatus) &&
      (scenario === "Unmatched document set" ? "SO-1099 PL-1099" : "SO-1024 Customer A")
        .toLowerCase()
        .includes(search.toLowerCase());
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search order or customer..."
          options={[
            "All",
            "Under review",
            "Ready to submit",
            "Pending approval",
            "Approved",
            "Unmatched",
            "No matching order",
          ]}
        />
        <Card>
          {!matchesCrosscheck ? (
            <Empty
              title="No cross-check records match"
              body="No record has this status and search combination."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : scenario === "Unmatched document set" ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Reference</th>
                    <th>Source documents</th>
                    <th>Open issues</th>
                    <th>Latest activity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("crosscheck-detail")}>
                    <td>
                      <b>SO-1099</b>
                      <small>Order not found</small>
                    </td>
                    <td>PL-1099</td>
                    <td>1</td>
                    <td>—</td>
                    <td>18 Nov · 09:15 SGT</td>
                    <td>
                      <Badge tone="red">No matching order</Badge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : !sentToCrosscheck ? (
            <Empty
              title="No document sets sent to cross-check"
              body="SO-1024 will appear here after Grace confirms the AI extraction."
              action={<Button onClick={() => navigate("documents")}>Open documents</Button>}
            />
          ) : scenario === "No matching record" ? (
            <Empty
              title="No matching order record"
              body="SO-1024 cannot be compared until a reference is selected."
              action={<Button onClick={() => reset("Baseline")}>Restore baseline match</Button>}
            />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Reference</th>
                    <th>Source documents</th>
                    <th>Open issues</th>
                    <th>Latest activity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("crosscheck-detail")}>
                    <td>
                      <b>SO-1024</b>
                      <small>Customer A</small>
                    </td>
                    <td>Existing order record</td>
                    <td>{activeDocumentIds.length}</td>
                    <td>
                      <b>
                        {scenario === "No issues"
                          ? missingDocument
                            ? 1
                            : 0
                          : openIssueCount + (missingDocument ? 1 : 0)}
                      </b>
                    </td>
                    <td>18 Nov · 09:15 SGT</td>
                    <td>
                      <Badge tone={crosscheckStatus === "Ready to submit" ? "green" : "amber"}>
                        {crosscheckStatus}
                      </Badge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </>
    );
  };

  const CrosscheckDetail = () => {
    if (scenario === "Unmatched document set") {
      return (
        <>
          <PageHeader />
          <Empty
            title="No matching order"
            body="No matching order found. PL-1099 refers to SO-1099, which isn't in Koda's order records, so it can't be checked yet."
            action={<Button onClick={() => navigate("crosscheck")}>Back to cross-check</Button>}
            icon="alert"
          />
        </>
      );
    }
    const missingDocumentMessage = missingDocument
      ? lang === "vi"
        ? `Chưa nhận được ${(
            viInterface[missingDocument.type] || missingDocument.type
          ).toLowerCase()} ${missingDocument.id}. Hãy thêm chứng từ này trước khi gửi phê duyệt.`
        : `${missingDocument.type} ${missingDocument.id} has not been received. Add it before submitting for approval.`
      : "";
    return (
      <>
        <PageHeader
          actions={
            <>
              <Button variant="secondary" onClick={() => openOrderHistory("SO-1024")}>
                View history
              </Button>
              {canApproveDoc && role !== "Mr Lim" && (
                <Button variant="danger" onClick={() => setModal("cancel")}>
                  Cancel record
                </Button>
              )}
            </>
          }
        />
        {approval === "cancelled" && (
          <div className="alert error">
            <Icon name="alert" />
            <div>
              <b>Record cancelled</b>
              <p>Further submission is unavailable. The record and its history remain visible.</p>
            </div>
          </div>
        )}
        {approval === "returned" && (
          <div className="alert warning">
            <Icon name="alert" />
            <div>
              <b>Returned by Mr Lim for review</b>
              <p>{decisionNote || "Additional evidence required."}</p>
            </div>
          </div>
        )}
        {missingDocument && (
          <div className="alert error missing-document-alert">
            <Icon name="alert" />
            <div>
              <b>{missingDocumentMessage}</b>
            </div>
            <Button onClick={() => navigate("upload")}>Add missing document</Button>
          </div>
        )}
        <div className="summary-strip">
          <div>
            <span>Reference</span>
            <b>SO-1024</b>
          </div>
          <div>
            <span>Documents checked</span>
            <b>{activeDocumentIds.length} of 4</b>
          </div>
          <div>
            <span>Differences</span>
            <b>{scenario === "No issues" ? 0 : activeIssues.length}</b>
          </div>
          <div>
            <span>Resolved</span>
            <b>{scenario === "No issues" ? 0 : resolvedCount}</b>
          </div>
          <div>
            <span>Unresolved</span>
            <b>{scenario === "No issues" ? 0 : openIssueCount}</b>
          </div>
        </div>
        <Card>
          <div className="section-head">
            <div>
              <h3>Field comparison</h3>
              <p>
                Original source values are preserved. Effective values appear only after verified
                resolution.
              </p>
            </div>
            <Badge tone={allResolved ? "green" : "amber"}>
              {allResolved
                ? "All resolved"
                : lang === "vi"
                  ? `${openIssueCount} chưa xử lý`
                  : `${openIssueCount} unresolved`}
            </Badge>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Order reference</th>
                  {documents.map((document) => (
                    <th key={document.id}>
                      {document.id}
                      {!activeDocumentIds.includes(document.id) && (
                        <Badge tone="red">Not received</Badge>
                      )}
                    </th>
                  ))}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {["qty", "sku", "destination"]
                  .map((id) => issues.find((item) => item.id === id)!)
                  .map((issue) => {
                    const issueActive = activeIssues.some((item) => item.id === issue.id);
                    const nearMiss = nearMissKind(issue.field, issue.observed, issue.expected);
                    const record = resolutionRecords[issue.id];
                    return (
                      <tr key={issue.id}>
                        <td>
                          <b>{issue.field}</b>
                        </td>
                        <td>{issue.expected}</td>
                        {documents.map((document) => {
                          if (!activeDocumentIds.includes(document.id))
                            return <td key={document.id}>—</td>;
                          if (document.id !== issue.doc)
                            return <td key={document.id}>{issue.expected}</td>;
                          return (
                            <td key={document.id} className="mismatch">
                              {issue.observed}
                              {nearMiss && (
                                <div style={{ marginTop: 4 }} title={nearMissText(issue)}>
                                  <Badge tone="amber">Possible typo</Badge>
                                </div>
                              )}
                              {record && (
                                <small>
                                  {record.accepted
                                    ? lang === "vi"
                                      ? "Chấp nhận nguyên trạng"
                                      : "Accepted as is"
                                    : `${lang === "vi" ? "Giá trị hiệu lực" : "Effective"}: ${record.effective}`}
                                </small>
                              )}
                            </td>
                          );
                        })}
                        <td>
                          {!issueActive ? (
                            <Badge tone="green">Match</Badge>
                          ) : role === "Mr Lim" ? (
                            <Badge tone={resolved[issue.id] ? "green" : "amber"}>
                              {issueStatusLabel(issue.id)}
                            </Badge>
                          ) : (
                            <button
                              className={`badge ${resolved[issue.id] ? "green" : "amber"}`}
                              onClick={() => openIssue(issue.id)}
                            >
                              <span className="badge-dot" />
                              {issueStatusLabel(issue.id)}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                <tr>
                  <td>
                    <b>Amount</b>
                  </td>
                  <td>USD 54,000</td>
                  <td>{missingDocument?.id === "CI-1024" ? "—" : "USD 54,000"}</td>
                  <td>{missingDocument?.id === "PL-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "BL-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "DN-1024" ? "—" : "N/A"}</td>
                  <td>
                    <Badge tone="green">Match</Badge>
                  </td>
                </tr>
                <tr>
                  <td>
                    <b>Cartons</b>
                  </td>
                  <td>60</td>
                  <td>{missingDocument?.id === "CI-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "PL-1024" ? "—" : "60"}</td>
                  <td>{missingDocument?.id === "BL-1024" ? "—" : "N/A"}</td>
                  <td>{missingDocument?.id === "DN-1024" ? "—" : "N/A"}</td>
                  <td>
                    <Badge tone="green">Match</Badge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
        {role !== "Mr Lim" && (
          <div className="action-footer">
            <div>
              {!hasAllDocuments ? (
                businessAction("All four source documents are required before submission.")
              ) : !hasMatchedOrder ? (
                businessAction("Match an existing order reference before submission.")
              ) : !extractionConfirmed ? (
                businessAction("Confirm all required extraction checks before submission.")
              ) : hasOpenClarifications ? (
                businessAction(
                  "Waiting for a reply to a clarification email. Resolve that difference before submitting.",
                )
              ) : !allResolved && scenario !== "No issues" ? (
                businessAction(
                  lang === "vi"
                    ? `Còn ${openIssueCount} khác biệt cần được xử lý đã xác minh.`
                    : `${openIssueCount} differences still need verified resolutions.`,
                )
              ) : role !== "Grace" ? (
                businessAction("Switch to Grace, the document maker, to submit this review.")
              ) : approval === "pending" ? (
                businessAction(
                  "Already submitted once. Next action: Mr Lim reviews the approval queue.",
                )
              ) : (
                <div className="success-inline">
                  <Icon name="check" /> Ready for independent approval
                </div>
              )}
            </div>
            <Button
              disabled={
                !shipmentReady ||
                role !== "Grace" ||
                approval === "pending" ||
                approval === "approved"
              }
              onClick={() => {
                if (approval === "pending" || approval === "approved") return;
                setApproval("pending");
                log(
                  "Submitted document set for approval",
                  "SO-1024",
                  "AI Document Checking",
                  "approval-detail",
                  { reason: "All required extraction and differences reviewed" },
                );
                notify(
                  "Document set submitted by Grace",
                  "SO-1024",
                  "AI Document Checking",
                  "approval-detail",
                );
                navigate("crosscheck-detail");
                success("Submitted to Mr Lim for independent review");
              }}
            >
              {approval === "pending" ? "Pending approval" : "Submit for approval"}
            </Button>
          </div>
        )}
      </>
    );
  };

  const Approvals = () => (
    <>
      <PageHeader />
      <Searchbar placeholder="Search submitted document sets..." />
      <Card>
        {scenario === "Empty approval queue" || approval !== "pending" ? (
          <Empty
            title="No items awaiting approval"
            body="Document sets appear here only after all review issues are resolved and submitted."
            action={
              <Button variant="secondary" onClick={() => navigate("crosscheck")}>
                Open cross-check queue
              </Button>
            }
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Submitted by</th>
                  <th>Evidence</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr className="row-link" onClick={() => navigate("approval-detail")}>
                  <td>
                    <b>SO-1024</b>
                    <small>Customer A · 4 documents</small>
                  </td>
                  <td>
                    Grace<small>Shipping staff</small>
                  </td>
                  <td>
                    {lang === "vi"
                      ? `${activeIssues.length} khác biệt đã rà soát`
                      : `${activeIssues.length} differences reviewed`}
                  </td>
                  <td>18 Nov · 10:24 SGT</td>
                  <td>
                    <Badge tone="amber">Pending approval</Badge>
                  </td>
                  <td>
                    <Icon name="chevron" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );

  const ApprovalDetail = () => (
    <>
      <PageHeader
        actions={
          <Button variant="secondary" onClick={() => openOrderHistory("SO-1024")}>
            Record history
          </Button>
        }
      />
      {approval === "approved" && (
        <div className="success-box approval-done-banner" style={{ alignItems: "center" }}>
          <Icon name="check" />
          <div style={{ flex: 1 }}>
            <b>SO-1024 approved. Document issues are cleared on the dashboard.</b>
          </div>
          <Button onClick={() => navigate("dashboard")}>Back to dashboard</Button>
        </div>
      )}
      <div className="alert info">
        <Icon name="alert" />
        <div>
          <b>Approval scope</b>
          <p>
            This reviews source-document evidence only. Approval does not create production demand,
            update inventory or release a shipment.
          </p>
        </div>
      </div>
      <div className="approval-layout">
        <Card>
          <div className="section-head">
            <div>
              <h3>Review summary</h3>
              <p>Prepared by Grace · independently reviewed by shipping head</p>
            </div>
            <Badge
              tone={approval === "approved" ? "green" : approval === "returned" ? "red" : "amber"}
            >
              {approval === "approved"
                ? "Approved"
                : approval === "returned"
                  ? "Returned"
                  : "Pending approval"}
            </Badge>
          </div>
          {activeIssues.map((i) => (
            <div className="evidence-row" key={i.id}>
              <div>
                <span>
                  {i.doc} · {i.field}
                </span>
                <b>
                  {i.observed} <span className="arrow-text">→</span>{" "}
                  {resolutionRecords[i.id]
                    ? resolutionRecords[i.id].accepted
                      ? lang === "vi"
                        ? `${resolutionRecords[i.id].effective} (chấp nhận nguyên trạng)`
                        : `${resolutionRecords[i.id].effective} (accepted as is)`
                      : resolutionRecords[i.id].effective
                    : lang === "vi"
                      ? "Chưa xử lý"
                      : "Not resolved"}
                </b>
                <p>
                  {resolutionRecords[i.id]
                    ? `${resolutionRecords[i.id].reason} · ${resolutionRecords[i.id].evidence}`
                    : clarifications[i.id]
                      ? lang === "vi"
                        ? "Đang chờ phản hồi email làm rõ"
                        : "Waiting for reply to clarification email"
                      : lang === "vi"
                        ? "Chưa có cách xử lý đã xác minh"
                        : "No verified resolution recorded"}
                </p>
              </div>
              <div style={{ alignSelf: "center", flexShrink: 0 }}>
                <Badge tone={resolved[i.id] ? "green" : "amber"}>
                  {resolved[i.id]
                    ? resolutionRecords[i.id]?.accepted
                      ? "Accepted"
                      : "Evidence checked"
                    : clarifications[i.id]
                      ? "Waiting for reply"
                      : "Needs review"}
                </Badge>
              </div>
            </div>
          ))}
        </Card>
        <Card className="decision-card">
          <h3>Decision</h3>
          {approval === "approved" ? (
            <div className="decision-result">
              <div className="success-seal">
                <Icon name="check" size={28} />
              </div>
              <h3>Approved</h3>
              <p>Mr Lim · 18 Nov 2026, 10:32 SGT</p>
              {decisionNote && (
                <small>
                  {(lang === "vi" ? "Ghi chú rà soát: " : "Review note: ") + decisionNote}
                </small>
              )}
              <small>Verified corrections supported by the attached evidence.</small>
            </div>
          ) : approval === "returned" ? (
            <div className="decision-result">
              <div className="error-seal">
                <Icon name="alert" size={26} />
              </div>
              <h3>Returned for review</h3>
              <p>{decisionNote || "Additional evidence required."}</p>
              <Button onClick={() => navigate("crosscheck-detail")}>Return to cross-check</Button>
            </div>
          ) : canApproveDoc ? (
            <>
              <p>Review originals, effective values and reasons before deciding.</p>
              <Field label="Review note">
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Add a review note…"
                />
              </Field>
              {!reason.trim() && <small className="validation">Add a short review note.</small>}
              <div className="button-stack">
                <Button
                  disabled={!reason.trim()}
                  onClick={() => {
                    setApproval("approved");
                    setDecisionNote(reason.trim());
                    log(
                      "Approved shipping document set",
                      "SO-1024",
                      "AI Document Checking",
                      "approval-detail",
                      { reason },
                    );
                    notify(
                      "Document set approved by Mr Lim",
                      "SO-1024",
                      "AI Document Checking",
                      "approval-detail",
                    );
                    success("SO-1024 document set approved");
                  }}
                >
                  Approve document set
                </Button>
                <Button
                  variant="secondary"
                  disabled={!reason.trim()}
                  onClick={() => setModal("return-doc")}
                >
                  Return for review
                </Button>
              </div>
            </>
          ) : (
            businessAction(
              `Only Mr Lim, the shipping head, can approve this document set. Current role: ${role}.`,
            )
          )}
        </Card>
      </div>
    </>
  );

  const Stock = () => {
    const rows = [
      {
        id: "MAT-OAK-PNL",
        description: "Oak panel",
        onHand,
        reserved: 20,
        available,
        incoming: "30 panels · 25 Nov",
        unit: "panels",
        shortage: gap > 0,
        stale: scenario === "Stale stock",
      },
      {
        id: "MAT-STEEL-KIT",
        description: "Steel chair kit",
        onHand: 25,
        reserved: 0,
        available: 25,
        incoming: "None",
        unit: "kits",
        shortage: false,
        stale: false,
      },
      {
        id: "MAT-FABRIC",
        description: "Upholstery fabric",
        onHand: 35,
        reserved: 0,
        available: 35,
        incoming: "20 m · 21 Nov",
        unit: "metres",
        shortage: false,
        stale: false,
      },
    ];
    const activeFilter = filter === "All" ? "All materials" : filter;
    const filteredRows = rows.filter((row) => {
      const matchesSearch = `${row.id} ${row.description}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesFilter =
        activeFilter === "All materials" ||
        (activeFilter === "Shortage" && row.shortage) ||
        (activeFilter === "No shortage" && !row.shortage) ||
        (activeFilter === "Stale data" && row.stale);
      return matchesSearch && matchesFilter;
    });
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search material or description..."
          options={["All materials", "Shortage", "No shortage", "Stale data"]}
          allLabel="All materials"
        />
        <div className="units-note">
          <Icon name="alert" size={15} />
          Balances remain in their native units; panels, kits and metres are never totalled
          together.
        </div>
        <Card>
          {filteredRows.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>On hand</th>
                    <th>Reserved</th>
                    <th>Unreserved available</th>
                    <th>Incoming</th>
                    <th>Freshness</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => {
                    const sourceIndex = rows.findIndex((item) => item.id === row.id);
                    return (
                      <tr
                        className="row-link"
                        key={row.id}
                        onClick={() => {
                          setSelectedMaterial(row.id);
                          setModal("stock");
                        }}
                      >
                        <td>
                          <b>{row.id}</b>
                          <small>{row.description}</small>
                        </td>
                        <td>
                          {row.onHand} {row.unit}
                        </td>
                        <td>
                          {row.reserved} {row.unit}
                        </td>
                        <td>
                          <b>
                            {row.available} {row.unit}
                          </b>
                        </td>
                        <td>
                          {row.incoming}
                          {sourceIndex === 0 && <small>Too late for SO-26041</small>}
                          {sourceIndex === 2 && <small>Confirmed before cushion due date</small>}
                        </td>
                        <td>
                          <Badge tone={row.stale ? "amber" : "green"}>
                            {sourceIndex === 0 ? freshness : "18 Nov · current"}
                          </Badge>
                        </td>
                        <td>
                          <Icon name="chevron" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No materials match these filters"
              body="Adjust the material search or clear the stock-status filter."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </Card>
      </>
    );
  };

  const Requirements = () => {
    const requirementStatuses: Record<string, string> = {
      "SO-26041": scenario === "Missing BOM" ? "Missing BOM" : gap ? "Shortage" : "Covered",
      "SO-26042": "Covered",
      "SO-26043": "Incoming dependency",
    };
    const requirementSearch: Record<string, string> = {
      "SO-26041": "SO-26041 Customer A Oak tables MAT-OAK-PNL",
      "SO-26042": "SO-26042 Customer B Chairs MAT-STEEL-KIT",
      "SO-26043": "SO-26043 Customer C Cushions MAT-FABRIC",
    };
    const visibleRequirements = Object.keys(requirementStatuses).filter(
      (id) =>
        (filter === "All" || filter === requirementStatuses[id]) &&
        requirementSearch[id].toLowerCase().includes(search.toLowerCase()),
    );
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search order, product or material..."
          options={["All", "Shortage", "Covered", "Incoming dependency", "Missing BOM"]}
        />
        <Card>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Demand</th>
                  <th>Need date</th>
                  <th>BOM</th>
                  <th>Gross material need</th>
                  <th>Supply by date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRequirements.includes("SO-26041") && (
                  <tr
                    className="row-link"
                    onClick={() => openRequirement("SO-26041", "requirements")}
                  >
                    <td>
                      <b>SO-26041</b>
                      <small>Customer A · Oak tables</small>
                    </td>
                    <td>40 tables</td>
                    <td>20 Nov 2026</td>
                    <td>
                      {scenario === "Missing BOM" ? (
                        <Badge tone="red">Missing BOM</Badge>
                      ) : (
                        <>
                          4 panels / table<small>MAT-OAK-PNL</small>
                        </>
                      )}
                    </td>
                    <td>{scenario === "Missing BOM" ? "Unavailable" : `${gross} panels`}</td>
                    <td>{available + supplierSupply} panels</td>
                    <td>
                      <Badge tone={scenario === "Missing BOM" ? "amber" : gap ? "red" : "green"}>
                        {scenario === "Missing BOM"
                          ? "Missing BOM"
                          : gap
                            ? `${gap} panel gap`
                            : "Covered"}
                      </Badge>
                    </td>
                  </tr>
                )}
                {visibleRequirements.includes("SO-26042") && (
                  <tr
                    className="row-link"
                    onClick={() => openRequirement("SO-26042", "requirements")}
                  >
                    <td>
                      <b>SO-26042</b>
                      <small>Customer B · Chairs</small>
                    </td>
                    <td>20 chairs</td>
                    <td>22 Nov</td>
                    <td>
                      1 kit / unit<small>MAT-STEEL-KIT</small>
                    </td>
                    <td>20 kits</td>
                    <td>25 kits</td>
                    <td>
                      <Badge tone="green">Covered</Badge>
                    </td>
                  </tr>
                )}
                {visibleRequirements.includes("SO-26043") && (
                  <tr
                    className="row-link"
                    onClick={() => openRequirement("SO-26043", "requirements")}
                  >
                    <td>
                      <b>SO-26043</b>
                      <small>Customer C · Cushions</small>
                    </td>
                    <td>10 cushions</td>
                    <td>24 Nov</td>
                    <td>
                      5 m / unit<small>MAT-FABRIC</small>
                    </td>
                    <td>50 metres</td>
                    <td>
                      55 metres<small>Depends on 20 m incoming · 21 Nov</small>
                    </td>
                    <td>
                      <Badge tone="amber">Incoming dependency</Badge>
                    </td>
                  </tr>
                )}
                {visibleRequirements.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <Empty
                        title="No material requirements match"
                        body="No order has this coverage state and search combination."
                        action={
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setSearch("");
                              setFilter("All");
                            }}
                          >
                            Clear filters
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </>
    );
  };

  const RequirementDetail = () => {
    if (selectedRequirementOrder !== "SO-26041") {
      const isSteel = selectedRequirementOrder === "SO-26042";
      const detail = isSteel
        ? {
            customer: "Customer B",
            product: "20 chairs",
            material: "MAT-STEEL-KIT",
            usage: "1 kit per chair",
            net: "20 kits",
            gross: "20 kits",
            onHand: "25 kits",
            incoming: "None",
            usable: "25 kits",
            gap: "0 kits",
            date: "22 Nov 2026",
            lead: planningLeadTimes["MAT-STEEL-KIT"],
            orderBy: planningOrderBy["MAT-STEEL-KIT"],
            status: "Covered",
          }
        : {
            customer: "Customer C",
            product: "10 cushions",
            material: "MAT-FABRIC",
            usage: "5 m per cushion",
            net: "50 m",
            gross: "50 m",
            onHand: "35 m",
            incoming: "20 m · 21 Nov",
            usable: "55 m",
            gap: "0 m",
            date: "24 Nov 2026",
            lead: planningLeadTimes["MAT-FABRIC"],
            orderBy: planningOrderBy["MAT-FABRIC"],
            status: "Incoming dependency",
          };
      const detailDate =
        lang === "vi" ? (isSteel ? "22 tháng 11 năm 2026" : "24 tháng 11 năm 2026") : detail.date;
      const detailOrderBy =
        lang === "vi" ? (isSteel ? "15 tháng 11 năm 2026" : "27 tháng 6 năm 2026") : detail.orderBy;
      return (
        <>
          <PageHeader
            actions={
              <Button variant="secondary" onClick={() => setView(requirementOrigin)}>
                {lang === "vi"
                  ? requirementOrigin === "priorities"
                    ? "Quay lại ưu tiên"
                    : requirementOrigin === "shortages"
                      ? "Quay lại thiếu hụt"
                      : "Quay lại nhu cầu"
                  : `Back to ${
                      requirementOrigin === "priorities"
                        ? "priorities"
                        : requirementOrigin === "shortages"
                          ? "shortages"
                          : "requirements"
                    }`}
              </Button>
            }
          />
          <div className="calculation-grid">
            <Card>
              <span className="eyebrow">Confirmed demand</span>
              <strong className="big-number">{detail.product}</strong>
              <p>
                {detail.customer} · {detailDate}
              </p>
            </Card>
            <Card>
              <span className="eyebrow">Net BOM requirement</span>
              <strong className="big-number">{detail.net}</strong>
              <p>{detail.usage}</p>
            </Card>
            <Card>
              <span className="eyebrow">Supply by need date</span>
              <strong className="big-number">{detail.usable}</strong>
              <p>{detail.material}</p>
            </Card>
            <Card>
              <span className="eyebrow">Current gap</span>
              <strong className="big-number">{detail.gap}</strong>
              <p>{detail.status}</p>
            </Card>
          </div>
          <div className="detail-grid">
            <Card>
              <div className="section-head">
                <div>
                  <h3>Requirement calculation</h3>
                  <p>{selectedRequirementOrder} · confirmed production demand</p>
                </div>
                <Badge tone="green">No shortage</Badge>
              </div>
              <div className="calc-rows">
                <div>
                  <span>Order quantity</span>
                  <b>{detail.product}</b>
                </div>
                <div>
                  <span>BOM usage</span>
                  <b>{detail.usage}</b>
                </div>
                <div className="total">
                  <span>Gross material needed</span>
                  <b>{detail.gross}</b>
                </div>
              </div>
            </Card>
            <Card>
              <div className="section-head">
                <div>
                  <h3>Supply by need date</h3>
                  <p>{detailDate}</p>
                </div>
                <Badge tone={isSteel ? "green" : "amber"}>{detail.status}</Badge>
              </div>
              <div className="calc-rows">
                <div>
                  <span>On hand</span>
                  <b>{detail.onHand}</b>
                </div>
                <div>
                  <span>Confirmed incoming</span>
                  <b>{detail.incoming}</b>
                </div>
                <div className="total">
                  <span>Usable supply by date</span>
                  <b>{detail.usable}</b>
                </div>
              </div>
              {!isSteel && (
                <div className="late-supply">
                  <Icon name="clock" />
                  <div>
                    <b>Depends on the 20 m delivery on 21 Nov</b>
                    <p>The delivery is before the 24 Nov material need date.</p>
                  </div>
                </div>
              )}
            </Card>
          </div>
          <div className="action-footer">
            <div>
              <b>
                {lang === "vi"
                  ? `Thời gian cung ứng: ${detail.lead} ngày`
                  : `Lead time: ${detail.lead} calendar days`}
              </b>
              <p>
                {lang === "vi" ? "Ngày nên đặt" : "Suggested order-by"}: {detailOrderBy}
              </p>
            </div>
          </div>
        </>
      );
    }
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => setView(requirementOrigin)}>
              {lang === "vi"
                ? requirementOrigin === "priorities"
                  ? "Quay lại ưu tiên"
                  : requirementOrigin === "shortages"
                    ? "Quay lại thiếu hụt"
                    : "Quay lại nhu cầu"
                : `Back to ${
                    requirementOrigin === "priorities"
                      ? "priorities"
                      : requirementOrigin === "shortages"
                        ? "shortages"
                        : "requirements"
                  }`}
            </Button>
          }
        />
        {needsRecalc && !recalced && (
          <div className="alert warning">
            <Icon name="alert" />
            <div>
              <b>Approved parameter changed — recalculate</b>
              <p>
                Wastage rate v2 is approved. Current planning results are marked outdated until
                recalculated together.
              </p>
            </div>
            <Button
              onClick={() => {
                setRecalced(true);
                setNeedsRecalc(false);
                setProposalQty(gap);
                setProposal("draft");
                log(
                  "Recalculated dependent planning views",
                  "SO-26041",
                  "Material Planning",
                  "requirement-detail",
                  {
                    original: "178 panels · gap 98",
                    effective: `200 panels · gap ${200 - available}`,
                    reason: "Approved wastage rate v2",
                  },
                );
                success("Requirements, shortages and purchase suggestions recalculated");
              }}
            >
              Recalculate planning
            </Button>
          </div>
        )}{" "}
        {scenario === "Missing BOM" ? (
          <Empty
            title="BOM unavailable"
            body="A reliable requirement and purchase recommendation cannot be approved until the BOM is restored."
            action={<Button onClick={() => reset("Baseline")}>Restore baseline BOM</Button>}
          />
        ) : (
          <>
            <div className="calculation-grid">
              <Card>
                <span className="eyebrow">Demand</span>
                <strong className="big-number">
                  40 <small>tables</small>
                </strong>
                <p>4 MAT-OAK-PNL panels per table</p>
              </Card>
              <Card>
                <span className="eyebrow">Net BOM requirement</span>
                <strong className="big-number">
                  160 <small>panels</small>
                </strong>
                <p>40 × 4 panels</p>
              </Card>
              <Card>
                <span className="eyebrow">Gross requirement</span>
                <strong className="big-number">
                  {gross} <small>panels</small>
                </strong>
                <p>CEILING(160 ÷ (1 − {activeRate / 100}))</p>
              </Card>
              <Card>
                <span className="eyebrow">Current gap</span>
                <strong className="big-number danger-text">
                  {gap} <small>panels</small>
                </strong>
                <p>
                  {lang === "vi"
                    ? `${gross} nhu cầu − ${available + supplierSupply} nguồn cung sử dụng được`
                    : `${gross} need − ${available + supplierSupply} usable supply`}
                </p>
              </Card>
            </div>
            <div className="requirement-rate-comparison">
              {[
                {
                  title: "Current approved rate",
                  rate: activeRate,
                  grossNeed: gross,
                  currentGap: gap,
                },
                {
                  title: "Suggested rate",
                  rate: usageRate,
                  grossNeed: suggestedGross,
                  currentGap: suggestedGap,
                },
              ].map((rate) => (
                <Card key={rate.title} className="rate-option-card">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">{rate.title}</span>
                      <h2>{rate.rate}%</h2>
                    </div>
                    <Badge tone={rate.title === "Current approved rate" ? "green" : "amber"}>
                      {rate.title === "Current approved rate"
                        ? `v${wasteApproved ? 2 : 1}`
                        : `${usageRecords.length} records`}
                    </Badge>
                  </div>
                  <div className="calc-rows compact">
                    <div>
                      <span>Net BOM</span>
                      <b>160 panels</b>
                    </div>
                    <div>
                      <span>Loss allowance</span>
                      <b>{rate.grossNeed - 160} panels</b>
                    </div>
                    <div>
                      <span>Gross need</span>
                      <b>{rate.grossNeed} panels</b>
                    </div>
                    <div className="total">
                      <span>Gap</span>
                      <b className="danger-text">{rate.currentGap} panels</b>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            <div className="detail-grid">
              <Card>
                <div className="section-head">
                  <div>
                    <h3>Requirement calculation</h3>
                    <p>Nonrecoverable loss is a fraction of input, not a markup.</p>
                  </div>
                  <Badge tone="green">
                    {lang === "vi"
                      ? `Tỷ lệ đã phê duyệt v${wasteApproved ? 2 : 1} · ${activeRate}%`
                      : `Approved rate v${wasteApproved ? 2 : 1} · ${activeRate}%`}
                  </Badge>
                </div>
                <div className="calc-rows">
                  <div>
                    <span>Order quantity</span>
                    <b>40 tables</b>
                  </div>
                  <div>
                    <span>Net BOM</span>
                    <b>160 panels</b>
                  </div>
                  <div>
                    <span>Loss allowance</span>
                    <b>{gross - 160} panels</b>
                  </div>
                  <div className="total">
                    <span>Gross input needed</span>
                    <b>{gross} panels</b>
                  </div>
                </div>
                <button className="text-link" onClick={() => navigate("wastage-review")}>
                  View wastage evidence <Icon name="chevron" size={14} />
                </button>
              </Card>
              <Card>
                <div className="section-head">
                  <div>
                    <h3>Supply by need date</h3>
                    <p>{lang === "vi" ? "20 tháng 11 năm 2026" : "20 Nov 2026"}</p>
                  </div>
                  <Badge tone={freshness.includes("old") ? "amber" : "green"}>
                    {lang === "vi"
                      ? freshness.includes("old")
                        ? "Đã cũ 5 ngày"
                        : "18 tháng 11 · 08:40 SGT"
                      : freshness}
                  </Badge>
                </div>
                <div className="calc-rows">
                  <div>
                    <span>On hand</span>
                    <b>{onHand} panels</b>
                  </div>
                  <div>
                    <span>Reserved for other work</span>
                    <b>{lang === "vi" ? "−20 tấm" : "−20 panels"}</b>
                  </div>
                  <div>
                    <span>Supplier-confirmed by 20 Nov</span>
                    <b>+{supplierSupply} panels</b>
                  </div>
                  <div className="total">
                    <span>Usable supply</span>
                    <b>{available + supplierSupply} panels</b>
                  </div>
                </div>
                <div className="late-supply">
                  <Icon name="clock" />
                  <div>
                    <b>30 panels arriving 25 Nov are excluded</b>
                    <p>The confirmed date is after the 20 Nov material need date.</p>
                  </div>
                </div>
              </Card>
            </div>
            <div className="action-footer">
              <div>
                <b>{gap ? `${gap} panels remain uncovered` : "Material requirement covered"}</b>
                <p>
                  {lang === "vi"
                    ? `Thời gian cung ứng là ${planningLeadTimes["MAT-OAK-PNL"]} ngày. Ngày nên đặt là 22 tháng 8 năm 2026.`
                    : `Lead time is ${planningLeadTimes["MAT-OAK-PNL"]} calendar days. Suggested order-by was ${planningOrderBy["MAT-OAK-PNL"]}.`}
                </p>
              </div>
              <Button disabled={!gap} onClick={() => navigate("purchase-detail")}>
                Review purchase proposal
              </Button>
            </div>
          </>
        )}
      </>
    );
  };

  const Shortages = () => {
    const requirementRows = [
      {
        order: "SO-26041",
        material: "MAT-OAK-PNL",
        product: "Oak tables",
        need: scenario === "Missing BOM" ? "Unavailable" : `${gross} panels`,
        supply: `${available + supplierSupply} panels`,
        gap:
          scenario === "Missing BOM"
            ? "—"
            : scenario === "No shortages"
              ? "0 panels"
              : `${gap} panels`,
        hasGap: scenario !== "Missing BOM" && scenario !== "No shortages" && gap > 0,
        date: "20 Nov 2026",
        lead: `${planningLeadTimes["MAT-OAK-PNL"]} days`,
        orderBy: planningOrderBy["MAT-OAK-PNL"],
        status:
          scenario === "Missing BOM"
            ? "Missing BOM"
            : scenario === "Stale stock"
              ? "Stock stale"
              : gap
                ? "Overdue"
                : "Covered",
        stale: scenario === "Stale stock",
      },
      {
        order: "SO-26042",
        material: "MAT-STEEL-KIT",
        product: "Chairs",
        need: "20 kits",
        supply: "25 kits",
        gap: "0 kits",
        hasGap: false,
        date: "22 Nov 2026",
        lead: `${planningLeadTimes["MAT-STEEL-KIT"]} days`,
        orderBy: planningOrderBy["MAT-STEEL-KIT"],
        status: "Covered",
        stale: false,
      },
      {
        order: "SO-26043",
        material: "MAT-FABRIC",
        product: "Cushions",
        need: "50 m",
        supply: "55 m",
        gap: "0 m",
        hasGap: false,
        date: "24 Nov 2026",
        lead: `${planningLeadTimes["MAT-FABRIC"]} days`,
        orderBy: planningOrderBy["MAT-FABRIC"],
        status: "Incoming dependency",
        stale: false,
      },
    ];
    const rows =
      shortageView === "Current gaps"
        ? requirementRows.filter((row) => row.hasGap)
        : shortageView === "Stale inputs"
          ? requirementRows.filter((row) => row.stale)
          : requirementRows;
    return (
      <>
        <PageHeader />
        <div className="filter-pills">
          {(["Current gaps", "All requirements", "Stale inputs"] as const).map((option) => (
            <button
              key={option}
              className={shortageView === option ? "active" : ""}
              onClick={() => setShortageView(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <Card>
          {rows.length === 0 ? (
            <Empty
              title={
                shortageView === "Current gaps"
                  ? "No current material gaps"
                  : "No stale planning inputs"
              }
              body={
                shortageView === "Current gaps"
                  ? "All confirmed demand is covered by supply available on or before each need date."
                  : "No requirement is currently flagged with stale stock or planning inputs."
              }
            />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Material / order</th>
                    <th>Gross need</th>
                    <th>Supply by need date</th>
                    <th>Gap</th>
                    <th>Need date</th>
                    <th>Lead time</th>
                    <th>Order-by</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.order}>
                      <td>
                        <b>{row.material}</b>
                        <small>
                          {row.order} · {row.product}
                        </small>
                      </td>
                      <td>{row.need}</td>
                      <td>{row.supply}</td>
                      <td>
                        <b className={row.hasGap ? "danger-text" : ""}>{row.gap}</b>
                      </td>
                      <td>{row.date}</td>
                      <td>{row.lead}</td>
                      <td>{row.orderBy}</td>
                      <td>
                        <Badge
                          tone={row.hasGap ? "red" : row.status === "Covered" ? "green" : "amber"}
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td>
                        <Button
                          variant="secondary"
                          onClick={() => openRequirement(row.order, "shortages")}
                        >
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </>
    );
  };

  const Priorities = () => {
    const weightTotal = priorityWeights.customer + priorityWeights.penalty + priorityWeights.due;
    const weightsValid = weightTotal === 100;
    const rankedOrders = [
      {
        id: "SO-26041",
        customer: "Customer A · 40 oak tables",
        date: "20 Nov",
        customerScore: 90,
        penaltyScore: 100,
        dueScore: 100,
        penalty: true,
        reason:
          "Important customer · late-delivery penalty · earliest need date · material shortage",
        tone: "red",
      },
      {
        id: "SO-26042",
        customer: "Customer B · 20 chairs",
        date: "22 Nov",
        customerScore: 100,
        penaltyScore: 0,
        dueScore: 67,
        penalty: false,
        reason: "Top customer · no late-delivery penalty · materials ready",
        tone: "green",
      },
      {
        id: "SO-26043",
        customer: "Customer C · 10 cushions",
        date: "24 Nov",
        customerScore: 50,
        penaltyScore: 0,
        dueScore: 33,
        penalty: false,
        reason: "Depends on confirmed fabric delivery",
        tone: "amber",
      },
    ]
      .map((order) => ({
        ...order,
        score:
          (order.customerScore * priorityWeights.customer +
            order.penaltyScore * priorityWeights.penalty +
            order.dueScore * priorityWeights.due) /
          100,
      }))
      .sort((a, b) => b.score - a.score);
    const sliders = [
      ["customer", "Customer importance"],
      ["penalty", "Penalty risk"],
      ["due", "Due date"],
    ] as const;
    return (
      <>
        <PageHeader />
        <Card className="priority-weights-card">
          <div className="section-head">
            <div>
              <h3>Priority weights</h3>
              <p>Ranking updates immediately as the three factors change.</p>
            </div>
            <Badge tone={weightsValid ? "green" : "red"}>{weightTotal}%</Badge>
          </div>
          <div className="priority-sliders">
            {sliders.map(([key, label]) => (
              <label key={key}>
                <span>
                  <b>{label}</b>
                  <strong>{priorityWeights[key]}%</strong>
                </span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={priorityWeights[key]}
                  onChange={(event) =>
                    setPriorityWeights((weights) => ({
                      ...weights,
                      [key]: Number(event.target.value),
                    }))
                  }
                />
              </label>
            ))}
          </div>
          {!weightsValid && <small className="validation">Weights must add up to 100%.</small>}
          <div className="priority-save-row">
            <Field label="Reason for changing weights (required)">
              <input
                value={priorityReason}
                onChange={(event) => setPriorityReason(event.target.value)}
                placeholder="Explain the planning decision…"
              />
            </Field>
            <Button
              disabled={!weightsValid || !priorityReason.trim()}
              onClick={() => {
                log(
                  "Saved production priority weights",
                  "Production priorities",
                  "Material Planning",
                  "priorities",
                  {
                    effective: `Customer ${priorityWeights.customer}% · Penalty ${priorityWeights.penalty}% · Due date ${priorityWeights.due}%`,
                    reason: priorityReason.trim(),
                  },
                );
                success("Priority weights saved to Audit Logs");
                setPriorityReason("");
              }}
            >
              Save weights
            </Button>
          </div>
        </Card>
        <div className="alert info">
          <Icon name="alert" />
          <div>
            <b>How priority is determined</b>
            <p>
              Customer importance, penalty risk and due date use the saved weighting model. Material
              sufficiency alone cannot guarantee shipping dates.
            </p>
          </div>
        </div>
        <div className="priority-list">
          {rankedOrders.map((order, index) => (
            <Card
              className="priority-card"
              key={order.id}
              onClick={() => openRequirement(order.id, "priorities")}
            >
              <span className="priority-number">{index + 1}</span>
              <div className="priority-main">
                <h3>{order.id}</h3>
                <p>{order.customer}</p>
              </div>
              <div>
                <small>Material need date</small>
                <b>{order.date}</b>
              </div>
              <div>
                <small>Penalty flag</small>
                <b>{order.penalty ? "Yes" : "No"}</b>
              </div>
              <div>
                <small>Score</small>
                <b>{order.score.toFixed(1)}</b>
              </div>
              <div>
                <small>Reason</small>
                <span>
                  <Badge tone={order.tone}>{order.reason}</Badge>
                </span>
              </div>
              <Icon name="chevron" />
            </Card>
          ))}
        </div>
      </>
    );
  };

  const Purchases = () => {
    const purchaseStatus =
      proposal === "draft"
        ? "Draft"
        : proposal === "pending"
          ? "Pending approval"
          : proposal === "supplier"
            ? "Awaiting supplier confirmation"
            : proposal === "confirmed"
              ? "Supplier confirmed"
              : "Returned";
    const matchesPurchase =
      (filter === "All" || filter === purchaseStatus) &&
      "PP-26041 MAT-OAK-PNL SO-26041".toLowerCase().includes(search.toLowerCase());
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search proposal, material or order..."
          options={[
            "All",
            "Draft",
            "Pending approval",
            "Awaiting supplier confirmation",
            "Supplier confirmed",
            "Returned",
            "Approved",
          ]}
        />
        <Card>
          {matchesPurchase ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Proposal</th>
                    <th>Material / linked demand</th>
                    <th>Quantity</th>
                    <th>Need date</th>
                    <th>Suggested order-by</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="row-link" onClick={() => navigate("purchase-detail")}>
                    <td>
                      <b>PP-26041</b>
                    </td>
                    <td>
                      MAT-OAK-PNL<small>SO-26041</small>
                    </td>
                    <td>{proposalQty} panels</td>
                    <td>20 Nov 2026</td>
                    <td>
                      <span className="danger-text">
                        {planningOrderBy["MAT-OAK-PNL"]} · overdue
                      </span>
                    </td>
                    <td>
                      <Badge
                        tone={
                          proposal === "confirmed"
                            ? "green"
                            : proposal === "returned"
                              ? "red"
                              : "amber"
                        }
                      >
                        {purchaseStatus}
                      </Badge>
                    </td>
                    <td>
                      <Icon name="chevron" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No purchase proposals match"
              body="No proposal has this status and search combination."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </Card>
      </>
    );
  };

  const PurchaseDetail = () => {
    const gapAfterProposal = Math.max(0, gap - (proposalQuantityValid ? proposalQty : 0));
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("purchases")}>
              Back to suggestions
            </Button>
          }
        />
        <div className="alert error">
          <Icon name="clock" />
          <div>
            <b>Overdue — expedite or confirm an earlier supply date</b>
            <p>
              With a {planningLeadTimes["MAT-OAK-PNL"]}-day lead time, the suggested order-by date
              was {planningOrderBy["MAT-OAK-PNL"]}. A normal order placed today cannot arrive by 20
              Nov.
            </p>
          </div>
        </div>
        <div className="detail-grid">
          <Card>
            <div className="section-head">
              <div>
                <h3>Proposal summary</h3>
                <p>Internal sample proposal · no real PO action</p>
              </div>
              <Badge tone={proposal === "confirmed" ? "green" : "amber"}>
                {proposal === "draft"
                  ? "Draft"
                  : proposal === "pending"
                    ? "Pending approval"
                    : proposal === "supplier"
                      ? "Awaiting supplier confirmation"
                      : proposal === "confirmed"
                        ? "Supplier confirmed"
                        : "Returned"}
              </Badge>
            </div>
            <div className="key-grid">
              <div>
                <span>Material</span>
                <b>MAT-OAK-PNL</b>
              </div>
              <div>
                <span>Proposal quantity</span>
                <input
                  className="inline-quantity-input"
                  type="number"
                  min="1"
                  max="98"
                  step="1"
                  value={proposalQty}
                  disabled={proposal !== "draft"}
                  onChange={(event) => setProposalQty(Number(event.target.value))}
                />
                {proposalQty > 98 && (
                  <small className="validation">
                    Can't order more than the orders need (98 panels).
                  </small>
                )}
                {proposalQty < 1 && <small className="validation">Enter at least 1 panel.</small>}
              </div>
              <div>
                <span>Need date</span>
                <b>20 Nov 2026</b>
              </div>
              <div>
                <span>Order-by</span>
                <b className="danger-text">{planningOrderBy["MAT-OAK-PNL"]}</b>
              </div>
              <div>
                <span>On hand</span>
                <b>{onHand} panels</b>
              </div>
              <div>
                <span>Unreserved</span>
                <b>{available} panels</b>
              </div>
              <div>
                <span>Planned supply by date</span>
                <b>{supplierSupply} panels</b>
              </div>
              <div>
                <span>Gap after proposal</span>
                <b>{gapAfterProposal} panels</b>
              </div>
            </div>
            <div className="info-box">
              <b>Late incoming kept separate</b>
              <p>30 panels confirmed for 25 Nov are visible in stock but excluded here.</p>
            </div>
          </Card>
          <Card className="decision-card">
            <h3>Proposal actions</h3>
            {proposal === "draft" &&
              (canPlan ? (
                <>
                  <p>Submit the current {proposalQty}-panel gap for supervisor review.</p>
                  <Button
                    disabled={!proposalQuantityValid}
                    onClick={() => {
                      setProposal("pending");
                      log(
                        "Submitted purchase proposal",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                        {
                          effective: `${proposalQty} panels`,
                          reason: "Current uncovered requirement",
                        },
                      );
                      notify(
                        "Purchase proposal awaiting approval",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                      );
                      success("Proposal submitted to Mai");
                    }}
                  >
                    Submit for approval
                  </Button>
                </>
              ) : (
                businessAction("Only Minh, the production planner, can submit this proposal.")
              ))}
            {proposal === "pending" &&
              (canApprovePlan ? (
                <>
                  <Field label="Approval note">
                    <textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Why is this internal proposal appropriate?"
                    />
                  </Field>
                  <Button
                    disabled={!reason.trim()}
                    onClick={() => {
                      setProposal("supplier");
                      log(
                        "Approved internal purchase proposal",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                        { effective: `${proposalQty} panels`, reason },
                      );
                      notify(
                        "Internally approved; supplier confirmation needed",
                        "PP-26041",
                        "Material Planning",
                        "purchase-detail",
                      );
                      success("Approved internally; no stock was changed");
                    }}
                  >
                    Approve proposal
                  </Button>
                  <Button variant="secondary" onClick={() => setModal("return-purchase")}>
                    Return
                  </Button>
                </>
              ) : (
                businessAction("Only Mai, the planning supervisor, can approve this proposal.")
              ))}
            {proposal === "supplier" &&
              (canPlan ? (
                <>
                  <p>
                    Internal approval does not count as incoming supply. Record the explicit
                    supplier confirmation for this demo.
                  </p>
                  <Button onClick={() => setModal("supplier")}>Record supplier confirmation</Button>
                </>
              ) : (
                businessAction("Minh records the supplier confirmation after internal approval.")
              ))}
            {proposal === "confirmed" && (
              <div className="decision-result">
                <div className="success-seal">
                  <Icon name="check" size={28} />
                </div>
                <h3>Supplier confirmation recorded</h3>
                <p>{proposalQty} panels · 19 Nov 2026</p>
                <small>
                  Counts as planned supply by need date. On-hand stock remains {onHand}.
                </small>
              </div>
            )}
            {proposal === "returned" && (
              <>
                <p>Returned by Mai: {reason}</p>
                {canPlan && <Button onClick={() => setProposal("draft")}>Revise draft</Button>}
              </>
            )}
          </Card>
        </div>
      </>
    );
  };

  const Usage = () => (
    <>
      <PageHeader
        actions={
          <Button
            icon="plus"
            onClick={() => {
              setUsageInputDraft("10");
              setUsageNetDraft("8");
              setModal("usage");
            }}
          >
            Record sample usage
          </Button>
        }
      />
      {scenario === "No usage data" ? (
        <Card>
          <Empty
            title="No usage records in this preset"
            body="Add a positive input and a net quantity no greater than input to create evidence."
            action={<Button onClick={() => reset("Baseline")}>Restore sample evidence</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="metric-grid three">
            <Card>
              <span className="eyebrow">Actual input</span>
              <strong>
                {usageTotals.input}
                <small> panels</small>
              </strong>
              <p>Across {usageRecords.length} sample records</p>
            </Card>
            <Card>
              <span className="eyebrow">Net used in product</span>
              <strong>
                {usageTotals.net}
                <small> panels</small>
              </strong>
              <p>No recoverable returns</p>
            </Card>
            <Card>
              <span className="eyebrow">Nonrecoverable loss</span>
              <strong>
                {usageTotals.input - usageTotals.net}
                <small> panels</small>
              </strong>
              <p>{usageRate}% of input</p>
            </Card>
          </div>
          <Card>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Work record</th>
                    <th>Material</th>
                    <th>Planned net</th>
                    <th>Actual input</th>
                    <th>Loss</th>
                    <th>Source note</th>
                  </tr>
                </thead>
                <tbody>
                  {usageRecords.map((r, i) => (
                    <tr key={i}>
                      <td>{r.date} 2026</td>
                      <td>
                        <b>{r.work}</b>
                      </td>
                      <td>MAT-OAK-PNL</td>
                      <td>{r.net} panels</td>
                      <td>{r.input} panels</td>
                      <td>
                        <b>{r.input - r.net} panels</b>
                      </td>
                      <td>Production close-out sample</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="info-box wide">
            <b>Simple sample-based calculation</b>
            <p>
              Suggested rate = total nonrecoverable loss ÷ total input ={" "}
              {usageTotals.input - usageTotals.net} ÷ {usageTotals.input} = {usageRate}%. This is
              not an AI accuracy claim. An approved parameter keeps its version until a new proposal
              is approved.
            </p>
          </div>
        </>
      )}
    </>
  );

  const Wastage = () => (
    <>
      <PageHeader />
      <Card>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Material / scope</th>
                <th>Approved rate</th>
                <th>Suggestion</th>
                <th>Evidence</th>
                <th>Freshness</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {wastageMaterials.map((material) => {
                const evidence =
                  scenario === "No usage data" && material.id === "MAT-OAK-PNL"
                    ? 0
                    : material.id === "MAT-OAK-PNL"
                      ? usageRecords.length
                      : 2;
                const draft = draftWasteRates[material.id];
                return (
                  <tr
                    className="row-link"
                    key={material.id}
                    onClick={() => {
                      setSelectedWastageMaterial(material.id);
                      setManualWasteRate(
                        String(draft !== null ? draft * 100 : material.suggestion),
                      );
                      navigate("wastage-review");
                    }}
                  >
                    <td>
                      <b>{material.id}</b>
                      <small>{material.label}</small>
                    </td>
                    <td>
                      <b>{approvedWasteRates[material.id] * 100}%</b>
                    </td>
                    <td>
                      {evidence ? `${material.suggestion}% calculated suggestion` : "No usage data"}
                    </td>
                    <td>{evidence} records</td>
                    <td>14–17 Nov 2026</td>
                    <td>
                      <Badge tone={draft !== null ? "amber" : "green"}>
                        {draft !== null ? `Draft ${draft * 100}%` : "Approved parameter"}
                      </Badge>
                    </td>
                    <td>
                      <Icon name="chevron" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="info-box wide">
        <b>Planning uses approved versions only</b>
        <p>
          A suggestion or manual draft does not affect planning until Mai approves that material.
        </p>
      </div>
    </>
  );

  const WastageReview = () => {
    const selectedDraft = draftWasteRates[selectedWastageMaterial];
    const calculatedSuggestion = selectedEvidenceCount > 0 ? selectedWastage.suggestion : null;
    const reviewRate = selectedDraft !== null ? selectedDraft * 100 : calculatedSuggestion || 0;
    const evidence =
      selectedEvidenceCount === 0
        ? { input: 0, net: 0, loss: 0, unit: "panels" }
        : selectedWastageMaterial === "MAT-OAK-PNL"
          ? {
              input: usageTotals.input,
              net: usageTotals.net,
              loss: usageTotals.input - usageTotals.net,
              unit: "panels",
            }
          : selectedWastageMaterial === "MAT-STEEL-KIT"
            ? { input: 20, net: 20, loss: 0, unit: "kits" }
            : { input: 40, net: 38, loss: 2, unit: "m" };
    return (
      <>
        <PageHeader
          actions={
            <Button variant="secondary" onClick={() => navigate("wastage")}>
              Back to rates
            </Button>
          }
        />
        <div className="wastage-selector">
          <Field label="Material / batch scope">
            <select
              value={selectedWastageMaterial}
              onChange={(event) => {
                const materialId = event.target.value;
                const material = wastageMaterials.find((item) => item.id === materialId)!;
                setSelectedWastageMaterial(materialId);
                setManualWasteRate(
                  String(
                    draftWasteRates[materialId] !== null
                      ? draftWasteRates[materialId]! * 100
                      : material.suggestion,
                  ),
                );
                setReason("");
              }}
            >
              {wastageMaterials.map((material) => (
                <option value={material.id} key={material.id}>
                  {material.id} ·{" "}
                  {lang === "vi"
                    ? material.id === "MAT-OAK-PNL"
                      ? "Tấm gỗ sồi · sản xuất bàn gỗ sồi"
                      : material.id === "MAT-STEEL-KIT"
                        ? "Bộ thép · sản xuất ghế"
                        : "Vải · sản xuất đệm"
                    : material.label}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <span>Approved parameter</span>
            <b>{selectedApprovedRate}%</b>
          </div>
          <div>
            <span>Evidence records</span>
            <b>{selectedEvidenceCount}</b>
          </div>
        </div>
        {selectedEvidenceCount < 1 && (
          <div className="alert warning">
            <Icon name="alert" />
            <div>
              <b>No usage data for this material</b>
              <p>
                The material selector remains available so another eligible scope can be reviewed.
              </p>
            </div>
          </div>
        )}
        <div className="comparison-card">
          <div>
            <span>Current approved rate</span>
            <strong>{selectedApprovedRate}%</strong>
            <p>Current planning parameter</p>
          </div>
          <Icon name="chevron" size={28} />
          <div>
            <span>Calculated suggestion</span>
            <strong>{calculatedSuggestion === null ? "—" : `${calculatedSuggestion}%`}</strong>
            <p>
              {lang === "vi"
                ? `Dựa trên ${selectedEvidenceCount} bản ghi mẫu`
                : `Based on ${selectedEvidenceCount} sample records`}
            </p>
          </div>
        </div>
        <div className="detail-grid">
          <Card>
            <h3>Evidence calculation</h3>
            <div className="calc-rows">
              <div>
                <span>Total input</span>
                <b>
                  {evidence.input} {evidence.unit}
                </b>
              </div>
              <div>
                <span>Net in products</span>
                <b>
                  {evidence.net} {evidence.unit}
                </b>
              </div>
              <div>
                <span>Nonrecoverable loss</span>
                <b>
                  {evidence.loss} {evidence.unit}
                </b>
              </div>
              <div className="total">
                <span>Input-loss rate</span>
                <b>{calculatedSuggestion === null ? "—" : `${calculatedSuggestion}%`}</b>
              </div>
            </div>
            <p className="formula">
              {calculatedSuggestion === null
                ? "No calculation without usage evidence"
                : `(${evidence.input} − ${evidence.net}) ÷ ${evidence.input} = ${calculatedSuggestion}%`}
            </p>
            <div className="info-box">
              <b>Definition and assumptions</b>
              <p>
                {lang === "vi"
                  ? `Hao hụt là một phần của đầu vào. Bằng chứng chỉ áp dụng cho ${selectedWastageMaterial}.`
                  : `Loss is a fraction of input. Evidence is scoped to ${selectedWastageMaterial} only.`}
              </p>
            </div>
          </Card>
          <Card className="decision-card">
            <h3>Supervisor review</h3>
            <div className="rate-entry">
              <Field
                label="Manual proposed rate (%)"
                hint={
                  lang === "vi"
                    ? "Từ 0 đến dưới 100, tối đa hai chữ số thập phân. Được lưu dưới dạng phân số."
                    : "0 to less than 100, with up to two decimal places. Stored as a fraction."
                }
              >
                <input
                  type="number"
                  min="0"
                  max="99.99"
                  step="0.01"
                  value={manualWasteRate}
                  onChange={(event) => setManualWasteRate(event.target.value)}
                />
              </Field>
              {!manualRateValid && (
                <small className="validation">
                  Enter a percentage from 0 to below 100 with no more than two decimal places.
                </small>
              )}
              <div className="rate-compare">
                <span>
                  Calculated suggestion:{" "}
                  {calculatedSuggestion === null ? "No data" : `${calculatedSuggestion}%`}
                </span>
                <span>Manual draft: {manualRateValid ? `${manualRateNumber}%` : "Invalid"}</span>
              </div>
              {(canPlan || canApprovePlan) && (
                <Button
                  variant="secondary"
                  disabled={!manualRateValid}
                  onClick={() => {
                    setDraftWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: manualRateNumber / 100,
                    }));
                    log(
                      "Saved manual wastage-rate draft",
                      selectedWastageMaterial,
                      "Material Planning",
                      "wastage-review",
                      {
                        effective: `${manualRateNumber}% (${manualRateNumber / 100})`,
                        reason: "Manual review draft",
                      },
                    );
                    success(`${manualRateNumber}% saved as draft for ${selectedWastageMaterial}`);
                  }}
                >
                  Save manual draft
                </Button>
              )}
            </div>
            {canApprovePlan ? (
              <>
                <Field label="Reason for decision">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={
                      lang === "vi"
                        ? "Giải thích vì sao mẫu này hỗ trợ thay đổi…"
                        : "Explain why this sample supports the change…"
                    }
                  />
                </Field>
                <Button
                  disabled={!reason.trim() || selectedEvidenceCount < 1 || selectedDraft === null}
                  onClick={() => {
                    const approvedFraction = selectedDraft!;
                    const approvedPercent = approvedFraction * 100;
                    setApprovedWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: approvedFraction,
                    }));
                    setDraftWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: null,
                    }));
                    if (selectedWastageMaterial === "MAT-OAK-PNL") {
                      setWasteApproved(true);
                      setNeedsRecalc(true);
                      setRecalced(false);
                      setProposal("draft");
                      setProposalQty(
                        Math.max(0, Math.ceil(160 / (1 - approvedFraction)) - available),
                      );
                    }
                    log(
                      "Approved manual wastage rate",
                      selectedWastageMaterial,
                      "Material Planning",
                      "wastage-review",
                      {
                        original: `${selectedApprovedRate}%`,
                        effective: `${approvedPercent}% (${approvedFraction})`,
                        reason,
                      },
                    );
                    if (selectedWastageMaterial === "MAT-OAK-PNL")
                      notify(
                        "New approved wastage rate requires recalculation",
                        "SO-26041",
                        "Material Planning",
                        "requirement-detail",
                      );
                    success(`${approvedPercent}% approved for ${selectedWastageMaterial}`);
                  }}
                >
                  {lang === "vi"
                    ? `Phê duyệt ${reviewRate}% làm phiên bản mới`
                    : `Approve ${reviewRate}% as new version`}
                </Button>
                {selectedDraft === null && selectedEvidenceCount > 0 && (
                  <small className="validation">Save the draft rate first, then approve it.</small>
                )}
                <Button
                  variant="secondary"
                  disabled={!reason.trim()}
                  onClick={() => {
                    setDraftWasteRates((rates) => ({
                      ...rates,
                      [selectedWastageMaterial]: null,
                    }));
                    success("Draft rejected; approved rate remains unchanged");
                  }}
                >
                  Reject suggestion
                </Button>
              </>
            ) : (
              businessAction(
                "Minh can save a draft. Only Mai can approve or reject the selected parameter.",
              )
            )}
          </Card>
        </div>
      </>
    );
  };

  const Requisitions = () => {
    const statusLabel = (status: RequisitionRecord["status"]) =>
      status === "draft"
        ? "Draft"
        : status === "submitted"
          ? "Submitted"
          : status === "approved"
            ? "Approved"
            : status === "issued"
              ? "Issued"
              : "Returned";
    const visibleRequisitions = requisitions.filter(
      (record) =>
        (filter === "All" || filter === statusLabel(record.status)) &&
        `${record.id} ${record.workOrder} ${record.material}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
    return (
      <>
        <PageHeader
          actions={
            canPlan ? (
              <div className="header-action-group">
                <Button variant="secondary" onClick={() => setModal("scan-slips")}>
                  Scan handwritten slips
                </Button>
                <Button icon="plus" onClick={createNewRequisition}>
                  New request
                </Button>
              </div>
            ) : undefined
          }
        />
        <Searchbar
          placeholder="Search requisition or work order..."
          options={["All", "Draft", "Submitted", "Approved", "Issued", "Returned"]}
        />
        <Card>
          {visibleRequisitions.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Work order</th>
                    <th>Material</th>
                    <th>Requested</th>
                    <th>Approved</th>
                    <th>Issued</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRequisitions.map((record) => (
                    <tr
                      className="row-link"
                      key={record.id}
                      onClick={() => {
                        setSelectedRequisitionId(record.id);
                        setIssueQty(String(record.quantity));
                        setReason("");
                        navigate("requisition-detail");
                      }}
                    >
                      <td>
                        <b>{record.id}</b>
                      </td>
                      <td>
                        {record.workOrder}
                        <small>Separate existing work order</small>
                      </td>
                      <td>{record.material}</td>
                      <td>{record.quantity} panels</td>
                      <td>{record.approvedQty ?? "—"}</td>
                      <td>{record.issuedQty ?? "—"}</td>
                      <td>
                        <Badge
                          tone={
                            record.status === "issued"
                              ? "green"
                              : record.status === "returned"
                                ? "red"
                                : "amber"
                          }
                        >
                          {record.status === "approved"
                            ? "Approved · not issued"
                            : statusLabel(record.status)}
                        </Badge>
                      </td>
                      <td>
                        <Icon name="chevron" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No material requisitions match"
              body="No request has this status and search combination."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </Card>
      </>
    );
  };

  const RequisitionDetail = () => (
    <>
      <PageHeader
        actions={
          <Button variant="secondary" onClick={() => navigate("requisitions")}>
            Back to requests
          </Button>
        }
      />
      <div className="detail-grid">
        <Card>
          <div className="section-head">
            <div>
              <h3>Material request</h3>
              <p>{selectedRequisition.id} · separate existing work order</p>
            </div>
            <Badge tone={req === "issued" ? "green" : "amber"}>
              {selectedRequisition.status === "draft"
                ? "Draft"
                : selectedRequisition.status === "submitted"
                  ? "Submitted"
                  : selectedRequisition.status === "approved"
                    ? "Approved · not issued"
                    : selectedRequisition.status === "issued"
                      ? "Issued"
                      : "Returned"}
            </Badge>
          </div>
          <div className="key-grid">
            <div>
              <span>Product</span>
              <b>
                {selectedRequisition.purpose === "Combined handwritten slips"
                  ? "Combined from handwritten slips"
                  : "10 oak tables"}
              </b>
            </div>
            <div>
              <span>Material</span>
              <b>MAT-OAK-PNL</b>
            </div>
            <div>
              <span>Approved rate</span>
              <b>
                {activeRate}% · v{wasteApproved ? 2 : 1}
              </b>
            </div>
            <div>
              <span>Requested</span>
              <b>{selectedRequisition.quantity} panels</b>
            </div>
            <div>
              <span>Available now</span>
              <b>{available} panels</b>
            </div>
            <div>
              <span>Purpose</span>
              <b>{selectedRequisition.purpose}</b>
            </div>
          </div>
          <div className="info-box">
            <b>No stock change on request or approval</b>
            <p>
              Only an explicit actual issue reduces on-hand stock. Reservations remain unchanged in
              this sample.
            </p>
          </div>
        </Card>
        <Card className="decision-card">
          <h3>Request workflow</h3>
          {selectedRequisition.status === "draft" &&
            (canPlan ? (
              <>
                <Field label="Requested quantity">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={selectedRequisition.quantity}
                    onChange={(event) =>
                      updateSelectedRequisition({ quantity: Number(event.target.value) })
                    }
                  />
                </Field>
                <Field label="Purpose">
                  <input
                    value={selectedRequisition.purpose}
                    onChange={(event) => updateSelectedRequisition({ purpose: event.target.value })}
                  />
                </Field>
                {(selectedRequisition.quantity <= 0 ||
                  !Number.isInteger(selectedRequisition.quantity) ||
                  !selectedRequisition.purpose.trim()) && (
                  <small className="validation">
                    Enter a positive whole-number quantity and a purpose.
                  </small>
                )}
                <Button
                  disabled={
                    selectedRequisition.quantity <= 0 ||
                    !Number.isInteger(selectedRequisition.quantity) ||
                    !selectedRequisition.purpose.trim()
                  }
                  onClick={() => {
                    updateSelectedRequisition({ status: "submitted" });
                    log(
                      "Submitted material requisition",
                      selectedRequisition.id,
                      "Material Planning",
                      "requisition-detail",
                      {
                        effective: `${selectedRequisition.quantity} panels`,
                        reason: selectedRequisition.purpose,
                      },
                    );
                    notify(
                      "Material requisition awaiting warehouse review",
                      selectedRequisition.id,
                      "Material Planning",
                      "requisition-detail",
                    );
                    success(`${selectedRequisition.id} submitted; stock unchanged`);
                  }}
                >
                  Submit request
                </Button>
              </>
            ) : (
              businessAction("Only Minh can submit this planning request.")
            ))}
          {selectedRequisition.status === "submitted" &&
            (canWarehouse ? (
              <>
                <Field label="Warehouse note">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Add stock check or return reason…"
                  />
                </Field>
                <Button
                  onClick={() => {
                    updateSelectedRequisition({
                      status: "approved",
                      approvedQty: selectedRequisition.quantity,
                    });
                    log(
                      "Approved material requisition",
                      selectedRequisition.id,
                      "Material Planning",
                      "requisition-detail",
                      {
                        effective: `Approved ${selectedRequisition.quantity} panels`,
                        reason: reason || "Availability checked",
                      },
                    );
                    success("Request approved; stock remains unchanged");
                  }}
                >
                  Approve request
                </Button>
                <Button
                  variant="secondary"
                  disabled={!reason.trim()}
                  onClick={() => updateSelectedRequisition({ status: "returned" })}
                >
                  Return
                </Button>
              </>
            ) : (
              businessAction("Only Lan, warehouse staff, can approve or return this request.")
            ))}
          {selectedRequisition.status === "approved" &&
            (canWarehouse ? (
              <>
                <p>
                  Approval is complete. Record the quantity physically issued as a separate action.
                </p>
                <Button
                  onClick={() => {
                    setIssueQty(
                      String(selectedRequisition.approvedQty || selectedRequisition.quantity),
                    );
                    setReason("");
                    setModal("issue");
                  }}
                >
                  Record actual issue
                </Button>
              </>
            ) : (
              businessAction("Only Lan can record the actual warehouse issue.")
            ))}
          {selectedRequisition.status === "issued" && (
            <div className="decision-result">
              <div className="success-seal">
                <Icon name="check" size={28} />
              </div>
              <h3>{selectedRequisition.issuedQty} panels issued</h3>
              <p>
                On hand {onHand} · Reserved 20 · Unreserved {available}
              </p>
              <small>This issue is complete and cannot be recorded twice.</small>
              <Button disabled>Already issued</Button>
            </div>
          )}
          {selectedRequisition.status === "returned" && (
            <>
              <p>Returned for revision: {reason}</p>
              {canPlan && (
                <Button onClick={() => updateSelectedRequisition({ status: "draft" })}>
                  Revise draft
                </Button>
              )}
            </>
          )}
        </Card>
      </div>
    </>
  );

  const Readiness = () => {
    const quantityValid =
      Number.isFinite(readinessQty) && readinessQty > 0 && Number.isInteger(readinessQty);
    const needed = Math.ceil((readinessQty * 4) / (1 - activeRate / 100));
    const hours = readinessQty * 0.5;
    const leftoverStock = Math.max(0, available + supplierSupply - gross);
    const matOk = needed <= leftoverStock,
      capOk = hours <= (scenario === "Insufficient capacity" ? 4 : 8),
      moq = readinessQty >= 10;
    const ready = quantityValid && matOk && capOk && moq;
    const complete = Math.floor((leftoverStock * (1 - activeRate / 100)) / 4);
    const gapWithExtra = Math.max(0, gross + needed - available - supplierSupply);
    return (
      <>
        <PageHeader />
        <div className="readiness-layout">
          <Card>
            <div className="section-head">
              <div>
                <h3>What-if proposal</h3>
                <p>No customer order or stock movement is created.</p>
              </div>
              {readinessReview && <Badge tone="green">Sent for manager review</Badge>}
            </div>
            <Field label="Desired quantity">
              <div className="quantity-control">
                <button onClick={() => setReadinessQty((q) => Math.max(1, q - 1))}>−</button>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={readinessQty}
                  onChange={(e) => setReadinessQty(Number(e.target.value))}
                />
                <button onClick={() => setReadinessQty((q) => q + 1)}>+</button>
                <span>tables</span>
              </div>
            </Field>
            {!quantityValid && (
              <small className="validation">
                Desired quantity must be a positive whole number of tables.
              </small>
            )}
            <div className="quick-qty">
              <span>Try a scenario:</span>
              {[9, 10, 17].map((q) => (
                <button
                  className={readinessQty === q ? "active" : ""}
                  onClick={() => setReadinessQty(q)}
                  key={q}
                >
                  {q} tables
                </button>
              ))}
            </div>
            <div className="capacity-highlight">
              <span>Estimated from leftover stock</span>
              <strong>{complete} complete tables</strong>
              <small>
                FLOOR({leftoverStock} × (1 − {activeRate / 100}) ÷ 4) · other components assumed
                sufficient
              </small>
            </div>
            {leftoverStock === 0 && (
              <div className="alert warning">
                <Icon name="alert" />
                <div>
                  <b>No leftover stock: SO-26041 already needs all available panels.</b>
                </div>
              </div>
            )}
            <div className="shortage-effect">
              <span>Effect on shortages</span>
              <b>
                Oak gap: {gap} → {gapWithExtra} panels
              </b>
              <small>
                {needed} extra panels for this proposal increase the uncovered requirement by{" "}
                {gapWithExtra - gap} panels.
              </small>
            </div>
            <Button
              disabled={!ready || readinessReview}
              onClick={() => {
                setReadinessReview(true);
                log(
                  "Sent readiness preview for manager review",
                  "Readiness preview",
                  "Material Planning",
                  "readiness",
                  {
                    effective: `${readinessQty} tables`,
                    reason: "Materials, capacity and MOQ checks passed",
                  },
                );
                notify(
                  "Readiness preview available for manager review",
                  "Readiness preview",
                  "Material Planning",
                  "readiness",
                );
                success("Preview sent for review; no order was confirmed");
              }}
            >
              {readinessReview ? "Sent for review" : "Send for manager review"}
            </Button>
          </Card>
          <Card>
            <div className="readiness-result">
              <span className={`result-icon ${ready ? "ok" : "bad"}`}>
                <Icon name={ready ? "check" : "alert"} size={26} />
              </span>
              <div>
                <span>Preview result</span>
                <h2>
                  {!quantityValid
                    ? "Invalid quantity"
                    : ready
                      ? "Ready for manager review"
                      : "Not ready"}
                </h2>
                <p>
                  {ready
                    ? "All demo checks pass. This is not an order confirmation."
                    : "Resolve the failed checks before manager review."}
                </p>
              </div>
            </div>
            <div className="check-cards">
              <div className={matOk ? "pass" : "fail"}>
                <Icon name={matOk ? "check" : "alert"} />
                <div>
                  <span>Materials</span>
                  <b>
                    {needed} panels needed · {leftoverStock} left after SO-26041
                  </b>
                  <small>
                    {matOk
                      ? "Sufficient leftover stock"
                      : "SO-26041 consumes the available oak panels first"}
                  </small>
                </div>
              </div>
              <div className={capOk ? "pass" : "fail"}>
                <Icon name={capOk ? "check" : "alert"} />
                <div>
                  <span>Capacity</span>
                  <b>
                    {hours} hours needed · {scenario === "Insufficient capacity" ? 4 : 8} available
                  </b>
                  <small>19–20 Nov demo window</small>
                </div>
              </div>
              <div className={moq ? "pass" : "fail"}>
                <Icon name={moq ? "check" : "alert"} />
                <div>
                  <span>Minimum quantity</span>
                  <b>{readinessQty} proposed · 10 MOQ</b>
                  <small>{moq ? "MOQ met" : "Below 10-unit MOQ"}</small>
                </div>
              </div>
              <div className="pass">
                <Icon name="clock" />
                <div>
                  <span>Input freshness</span>
                  <b>{freshness}</b>
                  <small>Review if stock becomes stale</small>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </>
    );
  };

  const Report = () => (
    <>
      <PageHeader
        actions={
          <Button
            icon="download"
            variant="secondary"
            onClick={() => {
              const csv = `Date,Work order,Net panels,Input panels,Loss panels\\n${usageRecords.map((r) => `${r.date} 2026,${r.work},${r.net},${r.input},${r.input - r.net}`).join("\\n")}`;
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
              a.download = "KodaFlow-wastage-sample.csv";
              a.click();
              success("Synthetic CSV downloaded");
            }}
          >
            Export sample CSV
          </Button>
        }
      />
      <div className="report-filter">
        <Field label="Period">
          <select>
            <option>14–17 Nov 2026</option>
          </select>
        </Field>
        <Field label="Material">
          <select>
            <option>MAT-OAK-PNL · Oak panel</option>
          </select>
        </Field>
        <Button variant="secondary" onClick={() => success("Report filters applied")}>
          Apply
        </Button>
      </div>
      <div className="metric-grid three">
        <Card>
          <span className="eyebrow">Input</span>
          <strong>
            {usageTotals.input}
            <small> panels</small>
          </strong>
          <p>100% of sample input</p>
        </Card>
        <Card>
          <span className="eyebrow">Net in product</span>
          <strong>
            {usageTotals.net}
            <small> panels</small>
          </strong>
          <p>
            {usageTotals.input ? Math.round((usageTotals.net / usageTotals.input) * 100) : 0}% of
            input
          </p>
        </Card>
        <Card>
          <span className="eyebrow">Nonrecoverable loss</span>
          <strong>
            {usageTotals.input - usageTotals.net}
            <small> panels</small>
          </strong>
          <p>{usageRate}% input-loss rate</p>
        </Card>
      </div>
      <Card>
        <div className="section-head">
          <div>
            <h3>Loss rate by sample record</h3>
            <p>Same source records as Production usage</p>
          </div>
          <Badge>14–17 Nov 2026</Badge>
        </div>
        <div className="chart-bars">
          {usageRecords.map((r, i) => {
            const pct = Math.round(((r.input - r.net) / r.input) * 100);
            return (
              <div className="chart-row" key={i}>
                <span>{r.date}</span>
                <div>
                  <i style={{ width: `${pct * 3}%` }} />
                </div>
                <b>{pct}%</b>
                <button className="text-link" onClick={() => navigate("usage")}>
                  {r.work}
                </button>
              </div>
            );
          })}
        </div>
        <div className="info-box">
          <b>Sample scope</b>
          <p>
            This report uses only the listed oak-panel records and does not claim proven
            sustainability or cost savings.
          </p>
        </div>
      </Card>
    </>
  );

  const Notifications = () => {
    const list = notices.filter(
      (n) =>
        (filter === "All" || (filter === "Unread" && !n.read) || n.source.includes(filter)) &&
        (n.issue + n.object).toLowerCase().includes(search.toLowerCase()),
    );
    return (
      <>
        <PageHeader
          actions={
            <Button
              variant="secondary"
              onClick={() => setNotices((n) => n.map((x) => ({ ...x, read: true })))}
            >
              Mark all read
            </Button>
          }
        />
        <div className="toolbar">
          <div className="search">
            <Icon name="search" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search updates..."
            />
          </div>
          <div className="filter-pills compact">
            {["All", "Unread", "AI Document", "Material"].map((x) => (
              <button className={filter === x ? "active" : ""} onClick={() => setFilter(x)} key={x}>
                {x}
              </button>
            ))}
          </div>
        </div>
        <Card className="notification-card">
          {list.length ? (
            list.map((n) => (
              <button
                className={`notice ${!n.read ? "unread" : ""}`}
                key={n.id}
                onClick={() => {
                  setNotices((v) => v.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                  navigate(n.view);
                }}
              >
                <span className="notice-icon">
                  <Icon name={n.source.startsWith("AI") ? "doc" : "box"} />
                </span>
                <div>
                  <span>{n.source}</span>
                  <b>{n.issue}</b>
                  <p>
                    {n.object} · {n.time}
                  </p>
                </div>
                <Icon name="chevron" />
              </button>
            ))
          ) : (
            <Empty
              title="No matching notifications"
              body="Try another filter or restore a baseline sample state."
            />
          )}
        </Card>
      </>
    );
  };

  const AuditLogs = () => {
    const activeFeature = filter === "All" ? "All features" : filter;
    const list = [...audits]
      .filter(
        (audit) =>
          (!auditObjectFilter || audit.object === auditObjectFilter) &&
          (activeFeature === "All features" || audit.feature === activeFeature) &&
          (audit.actor + audit.object + audit.action + audit.feature)
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .sort((a, b) => auditTimeValue(b.time) - auditTimeValue(a.time));
    return (
      <>
        <PageHeader />
        <Searchbar
          placeholder="Search actor, object or action..."
          options={["All features", "AI Document Checking", "Material Planning"]}
          allLabel="All features"
        />
        {auditObjectFilter && (
          <div
            className="audit-object-filter"
            style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 12px" }}
          >
            <small>Showing history for</small>
            <div className="filter-pills compact" style={{ margin: 0 }}>
              <button
                className="active"
                onClick={() => setAuditObjectFilter(null)}
                aria-label={
                  lang === "vi"
                    ? "Bỏ bộ lọc " + auditObjectFilter
                    : "Remove filter " + auditObjectFilter
                }
              >
                {auditObjectFilter} <span aria-hidden="true">×</span>
              </button>
            </div>
          </div>
        )}
        <Card>
          {list.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor / role</th>
                    <th>Source feature</th>
                    <th>Object</th>
                    <th>Action</th>
                    <th>Original → effective</th>
                    <th>Reason</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((a, i) => (
                    <tr key={i}>
                      <td>{a.time}</td>
                      <td>
                        <b>{a.actor}</b>
                        <small>{a.role}</small>
                      </td>
                      <td>{a.feature}</td>
                      <td>
                        <b>{a.object}</b>
                      </td>
                      <td>{a.action}</td>
                      <td>
                        {a.original || "—"}{" "}
                        {a.effective && (
                          <>
                            → <b>{a.effective}</b>
                          </>
                        )}
                      </td>
                      <td>{a.reason || "—"}</td>
                      <td>
                        <button className="icon-btn" onClick={() => navigate(a.view)}>
                          <Icon name="chevron" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="No audit records match"
              body="Try another source feature or clear the current search."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          )}
        </Card>
      </>
    );
  };

  const Settings = () => (
    <>
      <PageHeader />
      <div className="settings-layout">
        <Card>
          <h3>Workspace language</h3>
          <p>
            Updates navigation, shared controls and active view labels. Original document content
            remains unchanged.
          </p>
          <div className="choice-grid">
            <button className={lang === "en" ? "selected" : ""} onClick={() => setLang("en")}>
              <b>English</b>
              <span>Default workspace language</span>
              <i>{lang === "en" && <Icon name="check" />}</i>
            </button>
            <button className={lang === "vi" ? "selected" : ""} onClick={() => setLang("vi")}>
              <b>Tiếng Việt</b>
              <span>Giao diện tiếng Việt</span>
              <i>{lang === "vi" && <Icon name="check" />}</i>
            </button>
          </div>
        </Card>
        <Card>
          <h3>Display</h3>
          <p>Choose a comfortable text size for the entire workspace.</p>
          <h4 className="settings-subhead">Text size</h4>
          <div className="choice-grid text-size-grid">
            {textSizeOptions.map((option) => (
              <button
                className={textSize === option.value ? "selected" : ""}
                onClick={() => setTextSize(option.value)}
                key={option.value}
              >
                <b>{option.label}</b>
                <span>{option.percent}</span>
                <i>{textSize === option.value && <Icon name="check" />}</i>
              </button>
            ))}
          </div>
          <div className="text-size-preview">
            <b>{lang === "vi" ? "Xem trước" : "Preview"}:</b>{" "}
            {lang === "vi" ? "SO-1024 có 3 vấn đề cần rà soát." : "SO-1024 has 3 issues to review."}
          </div>
        </Card>
        <Card>
          <h3>Appearance</h3>
          <p>Theme applies to the entire KodaFlow workspace.</p>
          <div className="choice-grid">
            <button
              className={theme === "light" ? "selected" : ""}
              onClick={() => setTheme("light")}
            >
              <b>Light</b>
              <span>Warm off-white workspace</span>
              <i>{theme === "light" && <Icon name="check" />}</i>
            </button>
            <button className={theme === "dark" ? "selected" : ""} onClick={() => setTheme("dark")}>
              <b>Dark</b>
              <span>Lower-light workspace</span>
              <i>{theme === "dark" && <Icon name="check" />}</i>
            </button>
          </div>
        </Card>
        <Card>
          <h3>In-app notifications</h3>
          <p>Essential warnings remain visible in business screens.</p>
          <label className="toggle-row">
            <div>
              <b>Activity updates</b>
              <span>Approvals, returns and workflow changes</span>
            </div>
            <input
              type="checkbox"
              checked={activityPref}
              onChange={(e) => setActivityPref(e.target.checked)}
            />
          </label>
          <label className="toggle-row">
            <div>
              <b>Planning updates</b>
              <span>Shortages, stock counts and parameter changes</span>
            </div>
            <input
              type="checkbox"
              checked={planningPref}
              onChange={(e) => setPlanningPref(e.target.checked)}
            />
          </label>
        </Card>
        <div className="settings-actions">
          <Button
            variant="secondary"
            onClick={() => {
              setLang(savedPrefs.lang as any);
              setTheme(savedPrefs.theme as any);
              setTextSize(savedPrefs.textSize);
              setActivityPref(savedPrefs.activity);
              setPlanningPref(savedPrefs.planning);
              navigate("dashboard");
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              setSavedPrefs({
                lang,
                theme,
                textSize,
                activity: activityPref,
                planning: planningPref,
              });
              success("Settings saved for this demo session");
            }}
          >
            Save settings
          </Button>
        </div>
      </div>
    </>
  );

  const Login = () => (
    <div
      className={`app ${theme} login-shell`}
      key={lang}
      style={
        {
          "--text-scale": textSizeOptions.find((option) => option.value === textSize)?.scale || 1,
        } as React.CSSProperties
      }
    >
      <button
        className="language login-language"
        onClick={() => setLang((value) => (value === "en" ? "vi" : "en"))}
      >
        {lang === "en" ? "EN" : "VI"}
        <Icon name="chevron" size={12} />
      </button>
      <Card className="login-card">
        <div className="login-brand">
          <span className="koda-wordmark">KODΛ</span>
          <small>KodaFlow · {ui("Operations workspace")}</small>
        </div>
        <h1>{ui("Sign in")}</h1>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            handleLogin();
          }}
          noValidate
        >
          <label className="login-field">
            <span>{ui("Work email")}</span>
            <input
              type="email"
              autoComplete="username"
              value={loginEmail}
              aria-invalid={Boolean(loginErrors.email)}
              onChange={(event) => {
                setLoginEmail(event.target.value);
                setLoginErrors((errors) => ({ ...errors, email: undefined, form: undefined }));
              }}
            />
            {loginErrors.email && <small className="validation">{ui(loginErrors.email)}</small>}
          </label>
          <label className="login-field">
            <span>{ui("Password")}</span>
            <div className="password-input">
              <input
                type={showLoginPassword ? "text" : "password"}
                autoComplete="current-password"
                value={loginPassword}
                aria-invalid={Boolean(loginErrors.password)}
                onChange={(event) => {
                  setLoginPassword(event.target.value);
                  setLoginErrors((errors) => ({
                    ...errors,
                    password: undefined,
                    form: undefined,
                  }));
                }}
              />
              <button type="button" onClick={() => setShowLoginPassword((visible) => !visible)}>
                <Icon name="eye" size={15} />
                {ui(showLoginPassword ? "Hide" : "Show")}
              </button>
            </div>
            {loginErrors.password && (
              <small className="validation">{ui(loginErrors.password)}</small>
            )}
          </label>
          {loginErrors.form && <div className="login-error">{ui(loginErrors.form)}</div>}
          <Button>{ui("Sign in")}</Button>
        </form>
        <div className="demo-accounts">
          <b>{ui("Demo accounts")}</b>
          {demoAccounts.map((account) => (
            <button
              type="button"
              key={account.email}
              onClick={() => {
                setLoginEmail(account.email);
                setLoginPassword("demo1234");
                setLoginErrors({});
              }}
            >
              <span>
                <b>{account.email}</b>
                <small>{ui(account.label)}</small>
              </span>
              <Icon name="chevron" size={14} />
            </button>
          ))}
        </div>
      </Card>
    </div>
  );

  const AccessDenied = () => (
    <Empty
      title="You don't have access to this page"
      body={accessTooltip(view)}
      action={<Button onClick={() => navigate("dashboard")}>Back to dashboard</Button>}
      icon="lock"
    />
  );

  const render = () => {
    if (!canAccessView(view))
      return view === "approval-detail" && role === "Grace" ? (
        <>
          <PageHeader />
          <Empty
            title="You can't approve your own check"
            body="Grace prepared the SO-1024 review, so someone independent has to approve it. Mr Lim (Shipping head) makes the approval decision."
            action={
              <Button onClick={() => navigate("crosscheck-detail")}>Back to cross-check</Button>
            }
            icon="alert"
          />
        </>
      ) : (
        <AccessDenied />
      );
    const map: Partial<Record<View, React.ReactNode>> = {
      dashboard: Dashboard(),
      documents: Documents(),
      upload: Upload(),
      extraction: Extraction(),
      crosscheck: CrosscheckQueue(),
      "crosscheck-detail": CrosscheckDetail(),
      approvals: Approvals(),
      "approval-detail": ApprovalDetail(),
      stock: Stock(),
      requirements: Requirements(),
      "requirement-detail": RequirementDetail(),
      shortages: Shortages(),
      priorities: Priorities(),
      purchases: Purchases(),
      "purchase-detail": PurchaseDetail(),
      usage: Usage(),
      wastage: Wastage(),
      "wastage-review": WastageReview(),
      requisitions: Requisitions(),
      "requisition-detail": RequisitionDetail(),
      readiness: Readiness(),
      report: Report(),
      notifications: Notifications(),
      audit: AuditLogs(),
      settings: Settings(),
    };
    return map[view];
  };

  const ModalView = () => {
    if (!modal) return null;
    const current = issues.find((i) => i.id === issueId)!;
    const materialDetail =
      selectedMaterial === "MAT-STEEL-KIT"
        ? {
            id: "MAT-STEEL-KIT",
            name: "Steel chair kit",
            onHand: 25,
            reserved: 0,
            available: 25,
            unit: "kits",
            incoming: "None",
            freshness: "18 Nov · current",
            movement: "Receipt · 15 Nov",
          }
        : selectedMaterial === "MAT-FABRIC"
          ? {
              id: "MAT-FABRIC",
              name: "Upholstery fabric",
              onHand: 35,
              reserved: 0,
              available: 35,
              unit: "m",
              incoming: "20 m · 21 Nov",
              freshness: "18 Nov · current",
              movement: "Issue · 17 Nov",
            }
          : {
              id: "MAT-OAK-PNL",
              name: "Oak panel",
              onHand,
              reserved: 20,
              available,
              unit: "panels",
              incoming: "30 panels · 25 Nov",
              freshness,
              movement: "Receipt · 12 Nov",
            };
    const readableSlips = handwrittenSlips.filter(
      (slip) =>
        !slip.unreadable &&
        slip.workOrder.trim() &&
        slip.material === "MAT-OAK-PNL" &&
        Number(slip.quantity) > 0,
    );
    const combinedSlipQuantity = readableSlips.reduce(
      (total, slip) => total + Number(slip.quantity),
      0,
    );
    const slipHasInvalidField = handwrittenSlips.some(
      (slip) =>
        !slip.unreadable &&
        (!slip.workOrder.trim() ||
          !(Number(slip.quantity) >= 1) ||
          !Number.isInteger(Number(slip.quantity))),
    );
    const close = () => {
      setModal(null);
      setReason("");
      setVerifiedValue("");
      setEvidenceNote("");
    };
    return (
      <div
        className="modal-backdrop"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div
          className={`modal ${modal === "demo" ? "demo-modal" : ""} ${modal === "scan-slips" ? "scan-slips-modal" : ""}`}
        >
          <div className="modal-head">
            <div>
              <h2>
                {modal === "demo"
                  ? "Demo controls"
                  : modal === "reset"
                    ? "Reset sample data"
                    : modal === "stock"
                      ? `${materialDetail.id} stock detail`
                      : modal === "resolve"
                        ? "Resolve source difference"
                        : modal === "cancel"
                          ? "Cancel document record"
                          : modal === "usage"
                            ? "Record sample usage"
                            : modal === "issue"
                              ? "Record actual issue"
                              : modal === "scan-slips"
                                ? "Scan handwritten slips"
                                : modal === "supplier"
                                  ? "Record supplier confirmation"
                                  : modal.includes("return")
                                    ? "Return for review"
                                    : "Confirm action"}
              </h2>
              {modal === "demo" && <p>Switch role or load a coherent sample state.</p>}
            </div>
            <button className="icon-btn" onClick={close}>
              <Icon name="close" />
            </button>
          </div>
          <div className="modal-body">
            {modal === "demo" && (
              <>
                <Field label="Current demo user">
                  <div className="role-grid">
                    {(Object.keys(roleInfo) as Role[]).map((r) => (
                      <button
                        className={role === r ? "selected" : ""}
                        onClick={() => {
                          signInAsRole(r);
                          success(`Switched to ${r}`);
                        }}
                        key={r}
                      >
                        <span className="avatar">{r === "Mr Lim" ? "ML" : r[0]}</span>
                        <span>
                          <b>{r}</b>
                          <small>{roleInfo[r]}</small>
                        </span>
                        {role === r && <Icon name="check" />}
                      </button>
                    ))}
                  </div>
                </Field>
                <div className="user-session-actions">
                  <Button variant="secondary" onClick={signOut}>
                    Sign out
                  </Button>
                </div>
                <Field
                  label="Scenario preset"
                  hint="Loading a preset restores its explicitly labelled coherent sample state."
                >
                  <select value={scenario} onChange={(e) => reset(e.target.value as Scenario)}>
                    {scenarios.map((s) => (
                      <option key={s} value={s}>
                        {lang === "vi" ? viInterface[s] || s : s}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="danger-zone">
                  <div>
                    <b>Reset sample data</b>
                    <p>Return all business records, notices and history to the selected preset.</p>
                  </div>
                  <Button variant="danger" onClick={() => setModal("reset")}>
                    Reset…
                  </Button>
                </div>
              </>
            )}
            {modal === "reset" && (
              <>
                <div className="confirm-icon">
                  <Icon name="alert" size={28} />
                </div>
                <h3>
                  {lang === "vi"
                    ? `Đặt lại về “${viInterface[scenario] || scenario}”?`
                    : `Reset to “${scenario}”?`}
                </h3>
                <p>
                  {lang === "vi"
                    ? "Thao tác này khôi phục các bản ghi nghiệp vụ của kịch bản và xóa các thao tác demo trong phiên này. Vai trò và tùy chọn của bạn được giữ nguyên."
                    : "This restores the preset's business records and removes demo actions from this session. Your role and preferences stay unchanged."}
                </p>
              </>
            )}
            {modal === "scan-slips" && (
              <>
                <div className="info-box">
                  <b>AI-read fields require review</b>
                  <p>Check and edit each readable field before creating the combined draft.</p>
                </div>
                <div className="slip-review-list">
                  {handwrittenSlips.map((slip, index) => (
                    <div className="slip-review-card" key={slip.id}>
                      <div className="section-head">
                        <div>
                          <span className="eyebrow">Sample slip {index + 1}</span>
                          <b>{slip.id}</b>
                        </div>
                        <Badge tone={slip.confidence >= 80 ? "green" : "red"}>
                          {slip.confidence}% confidence
                        </Badge>
                      </div>
                      <div
                        className="slip-photo"
                        data-preserve-language
                        title="Photo of the handwritten slip"
                        style={{
                          fontFamily: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
                          background: "#fffdf3",
                          border: "1px dashed #d8cda8",
                          borderRadius: 6,
                          padding: "8px 12px",
                          margin: "8px 0",
                          fontSize: 14,
                          lineHeight: 1.5,
                          color: "#3b3b3b",
                          transform: "rotate(-0.6deg)",
                          filter: slip.unreadable ? "blur(1.8px)" : "none",
                        }}
                      >
                        {slip.id === "SLIP-01"
                          ? "Lệnh SX: WO-26010 · Tấm gỗ sồi · SL: 30"
                          : slip.id === "SLIP-02"
                            ? "Lệnh SX: WO-26015 · Tấm gỗ sồi · SL: 20"
                            : "Lệnh SX: WO-26?? · gỗ s?i · SL: ?"}
                      </div>
                      {slip.unreadable ? (
                        <div className="alert error">
                          <Icon name="alert" />
                          <div>
                            <b>Slip unreadable. Retake the photo or type it in.</b>
                            <div className="inline-actions">
                              <Button
                                variant="secondary"
                                onClick={() => success("Ready for a clearer sample photo")}
                              >
                                Retake photo
                              </Button>
                              <Button
                                variant="secondary"
                                onClick={() =>
                                  setHandwrittenSlips((slips) =>
                                    slips.map((item) =>
                                      item.id === slip.id ? { ...item, unreadable: false } : item,
                                    ),
                                  )
                                }
                              >
                                Type it in
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="slip-fields">
                          <Field label="Work order">
                            <input
                              value={slip.workOrder}
                              onChange={(event) =>
                                setHandwrittenSlips((slips) =>
                                  slips.map((item) =>
                                    item.id === slip.id
                                      ? { ...item, workOrder: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </Field>
                          <Field label="Material">
                            <input
                              value={slip.material}
                              onChange={(event) =>
                                setHandwrittenSlips((slips) =>
                                  slips.map((item) =>
                                    item.id === slip.id
                                      ? { ...item, material: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </Field>
                          <Field label="Quantity">
                            <input
                              type="number"
                              min="1"
                              value={slip.quantity}
                              onChange={(event) =>
                                setHandwrittenSlips((slips) =>
                                  slips.map((item) =>
                                    item.id === slip.id
                                      ? {
                                          ...item,
                                          quantity: event.target.value
                                            ? Number(event.target.value)
                                            : "",
                                        }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </Field>
                          {(!slip.workOrder.trim() ||
                            !(Number(slip.quantity) >= 1) ||
                            !Number.isInteger(Number(slip.quantity))) && (
                            <small className="validation" style={{ gridColumn: "1 / -1" }}>
                              Enter the work order and a whole-number quantity of 1 or more before
                              creating the request.
                            </small>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="combined-request-line">
                  <span>Combined request</span>
                  <b>
                    MAT-OAK-PNL · {combinedSlipQuantity} panels ·{" "}
                    {readableSlips.map((slip) => slip.workOrder).join(" + ")}
                  </b>
                  <small>Creates one Draft; source slips remain listed above.</small>
                </div>
              </>
            )}
            {modal === "stock" && (
              <>
                <div className="material-detail-name">
                  <span>{materialDetail.id}</span>
                  <b>{materialDetail.name}</b>
                </div>
                <div className="balance-box">
                  <div>
                    <span>On hand</span>
                    <b>
                      {materialDetail.onHand} {materialDetail.unit}
                    </b>
                  </div>
                  <span>−</span>
                  <div>
                    <span>Reserved</span>
                    <b>
                      {materialDetail.reserved} {materialDetail.unit}
                    </b>
                  </div>
                  <span>=</span>
                  <div>
                    <span>Unreserved</span>
                    <b>
                      {materialDetail.available} {materialDetail.unit}
                    </b>
                  </div>
                </div>
                <div className="key-grid">
                  <div>
                    <span>Incoming</span>
                    <b>{materialDetail.incoming}</b>
                  </div>
                  <div>
                    <span>Freshness</span>
                    <b>{materialDetail.freshness}</b>
                  </div>
                  <div>
                    <span>Last counted</span>
                    <b>
                      {selectedMaterial === "MAT-OAK-PNL"
                        ? lastCounted
                        : "Lan · 17 Nov · 16:00 SGT"}
                    </b>
                  </div>
                  <div>
                    <span>Reservation</span>
                    <b>
                      {materialDetail.reserved} {materialDetail.unit} · other work
                    </b>
                  </div>
                  <div>
                    <span>Last movement</span>
                    <b>{materialDetail.movement}</b>
                  </div>
                </div>
                {canWarehouse && selectedMaterial === "MAT-OAK-PNL" ? (
                  <>
                    <Field label="Counted on-hand quantity">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={count}
                        onChange={(e) => setCount(e.target.value)}
                      />
                    </Field>
                    {(count.trim() === "" ||
                      Number(count) < 0 ||
                      !Number.isInteger(Number(count))) && (
                      <small className="validation">
                        Enter the counted quantity as a whole number, 0 or more.
                      </small>
                    )}
                    {count.trim() !== "" &&
                      Number(count) >= 0 &&
                      Number.isInteger(Number(count)) &&
                      Math.abs(Number(count) - onHand) >
                        Math.round(usageTotals.input / Math.max(1, usageRecords.length)) && (
                        <div className="alert warning count-check-alert">
                          <Icon name="alert" />
                          <div>
                            <b>This count looks very different</b>
                            <p>
                              {lang === "vi"
                                ? `Số đếm ${count} tấm lệch ${Math.abs(Number(count) - onHand)} tấm so với ${onHand} tấm trong hệ thống. Mỗi mẻ gần đây chỉ dùng khoảng ${Math.round(usageTotals.input / Math.max(1, usageRecords.length))} tấm, nên mức lệch này là bất thường. Hãy đếm lại hoặc ghi rõ lý do.`
                                : `Your count of ${count} panels is ${Math.abs(Number(count) - onHand)} away from the ${onHand} on record. Recent batches used about ${Math.round(usageTotals.input / Math.max(1, usageRecords.length))} panels each, so a gap this big is unusual. Recount, or explain the difference in the reason.`}
                            </p>
                          </div>
                        </div>
                      )}
                    <Field label="Reason (required)">
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g. Verified physical count after aisle check"
                      />
                    </Field>
                  </>
                ) : selectedMaterial === "MAT-OAK-PNL" ? (
                  businessAction("Only Lan, warehouse staff, can record a verified physical count.")
                ) : (
                  <div className="info-box">
                    <b>View-only sample balance</b>
                    <p>Physical count entry remains available for the oak-panel demonstration.</p>
                  </div>
                )}
              </>
            )}
            {modal === "resolve" && showIssueOriginal && (
              <div className="issue-original-view">
                <div className="source-head">
                  <div>
                    <b>{current.doc}</b>
                    <p>Original source · exact issue field</p>
                  </div>
                  <Badge>{current.field}</Badge>
                </div>
                <div className="paper issue-paper">
                  <div className="paper-brand">
                    KODA <span>FURNITURE</span>
                  </div>
                  <h3>
                    {current.doc === "PL-1024"
                      ? "PACKING LIST"
                      : current.doc === "BL-1024"
                        ? "BILL OF LADING"
                        : "PHIẾU GIAO HÀNG"}
                  </h3>
                  <div className="source-line highlight">
                    <span>{current.field}</span>
                    <b>{current.observed}</b>
                  </div>
                  <div className="source-line order-reference-line">
                    <span>Separate order reference · SO-1024</span>
                    <b>{current.expected}</b>
                  </div>
                  <p className="source-note">
                    The original document value is preserved. The order value is shown separately
                    for comparison.
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setShowIssueOriginal(false)}>
                  Back to issue
                </Button>
              </div>
            )}
            {modal === "resolve" && !showIssueOriginal && (
              <>
                <div className="issue-summary">
                  <span>
                    {current.doc} · {current.field}
                  </span>
                  <div>
                    <div>
                      <small>Order reference value</small>
                      <b>{current.expected}</b>
                    </div>
                    <div>
                      <small>Observed in source</small>
                      <b className="danger-text">{current.observed}</b>
                    </div>
                  </div>
                  <p>{current.impact}</p>
                </div>
                {nearMissText(current) && (
                  <div className="alert warning near-miss-alert">
                    <Icon name="alert" />
                    <div>
                      <b>Possible typo</b>
                      <p>{nearMissText(current)}</p>
                    </div>
                  </div>
                )}
                <div className="source-evidence">
                  <div>
                    <span>{`${lang === "vi" ? "Trích đoạn nguồn gốc" : "Original source excerpt"} · ${current.doc}`}</span>
                    <b>{current.excerpt}</b>
                    <small>The observed source value remains preserved after resolution.</small>
                  </div>
                  <Button variant="secondary" onClick={() => setShowIssueOriginal(true)}>
                    <Icon name="eye" size={15} /> View original
                  </Button>
                </div>
                <div className="field resolve-mode-label" style={{ marginBottom: -4 }}>
                  <span>How do you want to handle this difference?</span>
                </div>
                <div
                  className="source-toggle resolve-mode-toggle"
                  role="tablist"
                  style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", width: "100%" }}
                >
                  {(
                    [
                      ["correct", "Correct the value"],
                      ["accept", "Accept as is"],
                      ["ask", "Ask for clarification"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      role="tab"
                      aria-selected={resolveMode === mode}
                      className={resolveMode === mode ? "active" : ""}
                      onClick={() => setResolveMode(mode)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {resolveMode === "correct" && (
                  <>
                    <Field
                      label="Suggested value"
                      hint="From the existing order record only; it is not verified evidence."
                    >
                      <div className="suggested-value">
                        <input value={current.expected} readOnly />
                        <Button
                          variant="secondary"
                          onClick={() => setVerifiedValue(current.expected)}
                        >
                          Use suggestion
                        </Button>
                      </div>
                    </Field>
                    <Field
                      label="Verified effective value (required)"
                      hint={
                        issueId === "qty"
                          ? "Enter a positive whole number"
                          : "Enter the text verified from human evidence"
                      }
                    >
                      <input
                        type={issueId === "qty" ? "number" : "text"}
                        min={issueId === "qty" ? "1" : undefined}
                        step={issueId === "qty" ? "1" : undefined}
                        value={verifiedValue}
                        onChange={(event) => setVerifiedValue(event.target.value)}
                        placeholder={
                          issueId === "qty" ? "0" : "Enter only after human verification"
                        }
                      />
                    </Field>
                    <Field label="Resolution reason (required)">
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Why is this effective value verified?"
                      />
                    </Field>
                    <Field label="Human verification note (required)">
                      <textarea
                        value={evidenceNote}
                        onChange={(event) => setEvidenceNote(event.target.value)}
                        placeholder="Record the recount, corrected draft or item-code evidence checked…"
                      />
                    </Field>
                    {issueId === "qty" &&
                      verifiedValue.trim() &&
                      (!/^\d+$/.test(verifiedValue.trim()) || Number(verifiedValue) <= 0) && (
                        <small className="validation">
                          Quantity must be a positive whole number.
                        </small>
                      )}
                    {(!verifiedValue.trim() || !reason.trim() || !evidenceNote.trim()) && (
                      <small className="validation">
                        Enter a verified value, resolution reason and human verification note before
                        saving.
                      </small>
                    )}
                    <div className="info-box">
                      <b>Original preserved</b>
                      <p>This records an effective value; it does not alter the source document.</p>
                    </div>
                  </>
                )}
                {resolveMode === "accept" && (
                  <>
                    <p className="resolve-mode-note">
                      Keep the value observed in the source document. Use this when the difference
                      is expected and has been checked.
                    </p>
                    <Field label="Value kept">
                      <input value={current.observed} readOnly />
                    </Field>
                    <Field label="Reason for accepting (required)">
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Why is the source value acceptable?"
                      />
                    </Field>
                    <Field label="Human verification note (required)">
                      <textarea
                        value={evidenceNote}
                        onChange={(event) => setEvidenceNote(event.target.value)}
                        placeholder="Who confirmed it, and how?"
                      />
                    </Field>
                    {(!reason.trim() || !evidenceNote.trim()) && (
                      <small className="validation">
                        Enter a reason and a human verification note before accepting.
                      </small>
                    )}
                    <div className="info-box">
                      <b>Counts as resolved</b>
                      <p>
                        The status becomes Accepted. The original value stays on record for
                        approval.
                      </p>
                    </div>
                  </>
                )}
                {resolveMode === "ask" && (
                  <>
                    <Field label="To (required)">
                      <select value={clarifyTo} onChange={(e) => setClarifyTo(e.target.value)}>
                        <option value="">
                          {lang === "vi" ? "Chọn người nhận" : "Choose a recipient"}
                        </option>
                        {clarificationRecipients.map((recipient) => (
                          <option key={recipient.value} value={recipient.value}>
                            {recipient.value}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Subject (required)">
                      <input
                        value={clarifySubject}
                        onChange={(e) => setClarifySubject(e.target.value)}
                      />
                    </Field>
                    <Field label="Body (required)">
                      <textarea
                        className="email-body"
                        rows={10}
                        value={clarifyBody}
                        onChange={(e) => setClarifyBody(e.target.value)}
                      />
                    </Field>
                    {(!clarifyTo.trim() || !clarifySubject.trim() || !clarifyBody.trim()) && (
                      <small className="validation">To, subject and body are required.</small>
                    )}
                    <div className="info-box">
                      <b>Prototype: emails are not actually sent.</b>
                      <p>
                        Mark as sent sets this difference to Waiting for reply. It stays unresolved
                        and Mr Lim is notified.
                      </p>
                    </div>
                  </>
                )}
              </>
            )}
            {modal === "clarify" && (
              <>
                <p>This creates a pending clarification state only. It does not send an email.</p>
                <Field label="Clarification needed">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Describe the evidence needed…"
                  />
                </Field>
              </>
            )}
            {modal === "cancel" && (
              <>
                <div className="alert error">
                  <Icon name="alert" />
                  <div>
                    <b>Preserve history, stop further work</b>
                    <p>The record remains searchable and can be restored using Demo controls.</p>
                  </div>
                </div>
                <Field label="Cancellation reason (required)">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why should this review be cancelled?"
                  />
                </Field>
              </>
            )}
            {(modal === "return-doc" || modal === "return-purchase") && (
              <Field label="Return reason (required)">
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe what must be corrected…"
                />
              </Field>
            )}
            {modal === "usage" && (
              <>
                <Field label="Material">
                  <input value="MAT-OAK-PNL · panels" readOnly />
                </Field>
                <div className="two-fields">
                  <Field label="Actual input">
                    <input
                      id="usageInput"
                      type="number"
                      min="1"
                      value={usageInputDraft}
                      onChange={(event) => setUsageInputDraft(event.target.value)}
                    />
                  </Field>
                  <Field label="Net in product">
                    <input
                      id="usageNet"
                      type="number"
                      min="0"
                      value={usageNetDraft}
                      onChange={(event) => setUsageNetDraft(event.target.value)}
                    />
                  </Field>
                </div>
                <p className="field-hint">
                  Loss = input − net. No recoverable returns in this sample.
                </p>
              </>
            )}
            {modal === "issue" && (
              <>
                <div className="balance-box">
                  <div>
                    <span>Available</span>
                    <b>{available}</b>
                  </div>
                  <span>→</span>
                  <div>
                    <span>Requested</span>
                    <b>{selectedRequisition.quantity}</b>
                  </div>
                  <span>→</span>
                  <div>
                    <span>After issue</span>
                    <b>{available - Number(issueQty)} panels</b>
                  </div>
                </div>
                <Field label="Actually issued quantity">
                  <input
                    type="number"
                    min="1"
                    max={available}
                    value={issueQty}
                    onChange={(e) => setIssueQty(e.target.value)}
                  />
                </Field>
                {Number(issueQty) > available && (
                  <small className="validation">
                    Cannot issue more than {available} available panels.
                  </small>
                )}
                {Number(issueQty) >
                  (selectedRequisition.approvedQty || selectedRequisition.quantity) && (
                  <small className="validation">
                    Cannot issue more than the approved quantity of{" "}
                    {selectedRequisition.approvedQty || selectedRequisition.quantity}.
                  </small>
                )}
                <Field label="Issue note">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Warehouse issue reference…"
                  />
                </Field>
              </>
            )}
            {modal === "supplier" && (
              <>
                <Field label="Confirmed quantity">
                  <input value={`${proposalQty} panels`} readOnly />
                </Field>
                <Field label="Confirmed delivery date">
                  <input value="19 Nov 2026" readOnly />
                </Field>
                <Field label="Supporting note (required)">
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Supplier reference or confirmation note…"
                  />
                </Field>
                <div className="info-box">
                  <b>Planning effect</b>
                  <p>
                    This counts as planned supply by 20 Nov. It does not increase on-hand stock.
                  </p>
                </div>
              </>
            )}
          </div>
          <div className="modal-actions">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            {modal === "reset" && (
              <Button variant="danger" onClick={() => reset()}>
                Reset sample data
              </Button>
            )}
            {modal === "scan-slips" && (
              <Button
                disabled={
                  readableSlips.length < 1 || combinedSlipQuantity < 1 || slipHasInvalidField
                }
                onClick={() => {
                  const nextNumber =
                    Math.max(...requisitions.map((record) => Number(record.id.split("-")[1]))) + 1;
                  const workOrders = readableSlips.map((slip) => slip.workOrder);
                  const combined: RequisitionRecord = {
                    id: `MR-${nextNumber}`,
                    workOrder: workOrders.join(" + "),
                    material: "MAT-OAK-PNL",
                    quantity: combinedSlipQuantity,
                    purpose: "Combined handwritten slips",
                    status: "draft",
                  };
                  setRequisitions((records) => [...records, combined]);
                  setSelectedRequisitionId(combined.id);
                  log(
                    "Created combined material request from handwritten slips",
                    combined.id,
                    "Material Planning",
                    "requisition-detail",
                    {
                      effective: `MAT-OAK-PNL · ${combinedSlipQuantity} panels · ${workOrders.join(" + ")}`,
                      reason: "AI-read fields reviewed before draft creation",
                    },
                  );
                  close();
                  navigate("requisition-detail");
                  success(`${combined.id} created as Draft and logged`);
                }}
              >
                Create combined request
              </Button>
            )}
            {modal === "stock" && canWarehouse && selectedMaterial === "MAT-OAK-PNL" && (
              <Button
                disabled={
                  !reason.trim() ||
                  count.trim() === "" ||
                  Number(count) < 0 ||
                  !Number.isInteger(Number(count))
                }
                onClick={() => {
                  const old = onHand;
                  setOnHand(Number(count));
                  setLastCounted(`${role} · 18 Nov · 10:24 SGT`);
                  setProposal("draft");
                  setProposalQty(Math.max(0, gross - (Number(count) - 20)));
                  log(
                    "Recorded verified physical count",
                    "MAT-OAK-PNL",
                    "Material Planning",
                    "stock",
                    { original: `${old} panels`, effective: `${count} panels`, reason },
                  );
                  notify(
                    `Physical count updated on-hand to ${count} panels`,
                    "MAT-OAK-PNL",
                    "Material Planning",
                    "stock",
                  );
                  close();
                  success(`On-hand updated to ${count}; dependent gaps recalculated`);
                }}
              >
                Save physical count
              </Button>
            )}
            {modal === "resolve" && !showIssueOriginal && resolveMode === "correct" && (
              <Button
                disabled={
                  !verifiedValue.trim() ||
                  !reason.trim() ||
                  !evidenceNote.trim() ||
                  (issueId === "qty" &&
                    (!/^\d+$/.test(verifiedValue.trim()) || Number(verifiedValue) <= 0))
                }
                onClick={resolveIssue}
              >
                Save verified resolution
              </Button>
            )}
            {modal === "resolve" && !showIssueOriginal && resolveMode === "accept" && (
              <Button disabled={!reason.trim() || !evidenceNote.trim()} onClick={acceptIssue}>
                Accept as is
              </Button>
            )}
            {modal === "resolve" && !showIssueOriginal && resolveMode === "ask" && (
              <>
                <Button
                  variant="secondary"
                  disabled={!clarifyTo.trim() || !clarifySubject.trim() || !clarifyBody.trim()}
                  onClick={copyClarificationEmail}
                >
                  Copy email
                </Button>
                <Button
                  disabled={!clarifyTo.trim() || !clarifySubject.trim() || !clarifyBody.trim()}
                  onClick={markClarificationSent}
                >
                  Mark as sent
                </Button>
              </>
            )}
            {modal === "clarify" && (
              <Button
                disabled={!reason.trim()}
                onClick={() => {
                  setClarifications((items) => ({ ...items, [issueId]: reason.trim() }));
                  log(
                    "Created pending clarification",
                    "SO-1024",
                    "AI Document Checking",
                    "crosscheck-detail",
                    { reason },
                  );
                  close();
                  success("Clarification saved as pending; no email sent");
                }}
              >
                Save pending clarification
              </Button>
            )}
            {modal === "cancel" && (
              <Button
                variant="danger"
                disabled={!reason.trim()}
                onClick={() => {
                  setApproval("cancelled");
                  log(
                    "Cancelled document review",
                    "SO-1024",
                    "AI Document Checking",
                    "crosscheck-detail",
                    { reason },
                  );
                  close();
                  success("SO-1024 review cancelled");
                }}
              >
                Confirm cancellation
              </Button>
            )}
            {modal === "return-doc" && (
              <Button
                disabled={!reason.trim()}
                onClick={() => {
                  setApproval("returned");
                  setDecisionNote(reason.trim());
                  log(
                    "Returned document set for review",
                    "SO-1024",
                    "AI Document Checking",
                    "approval-detail",
                    { reason },
                  );
                  notify(
                    "Document set returned for review",
                    "SO-1024",
                    "AI Document Checking",
                    "crosscheck-detail",
                  );
                  close();
                  success("Returned to Grace for review");
                }}
              >
                Return document set
              </Button>
            )}
            {modal === "return-purchase" && (
              <Button
                disabled={!reason.trim()}
                onClick={() => {
                  setProposal("returned");
                  log(
                    "Returned purchase proposal",
                    "PP-26041",
                    "Material Planning",
                    "purchase-detail",
                    { reason },
                  );
                  close();
                  success("Proposal returned to Minh");
                }}
              >
                Return proposal
              </Button>
            )}
            {modal === "usage" && (
              <Button
                onClick={() => {
                  const input = Number(usageInputDraft),
                    net = Number(usageNetDraft);
                  if (input <= 0 || net < 0 || net > input) {
                    success("Enter positive input and net between 0 and input");
                    return;
                  }
                  setUsageRecords((r) => [
                    ...r,
                    { date: "18 Nov", work: `WO-260${r.length + 10}`, input, net },
                  ]);
                  log(
                    "Recorded production usage sample",
                    "MAT-OAK-PNL",
                    "Material Planning",
                    "usage",
                    {
                      effective: `Input ${input} · net ${net} · loss ${input - net}`,
                      reason: "Production close-out sample",
                    },
                  );
                  close();
                  success("Usage sample added; suggestion and report updated");
                }}
              >
                Save usage record
              </Button>
            )}
            {modal === "issue" && (
              <Button
                disabled={
                  !reason.trim() ||
                  Number(issueQty) <= 0 ||
                  Number(issueQty) > available ||
                  Number(issueQty) >
                    (selectedRequisition.approvedQty || selectedRequisition.quantity) ||
                  selectedRequisition.status === "issued"
                }
                onClick={() => {
                  const q = Number(issueQty);
                  setOnHand((h) => h - q);
                  updateSelectedRequisition({
                    status: "issued",
                    issuedQty: q,
                    issueReason: reason,
                  });
                  setProposal("draft");
                  setProposalQty(Math.max(0, gross - (available - q)));
                  log(
                    "Recorded actual material issue",
                    selectedRequisition.id,
                    "Material Planning",
                    "requisition-detail",
                    {
                      original: `On hand ${onHand}`,
                      effective: `Issued ${q} · on hand ${onHand - q}`,
                      reason,
                    },
                  );
                  notify(
                    `${q} panels issued; stock and planning updated`,
                    selectedRequisition.id,
                    "Material Planning",
                    "requisition-detail",
                  );
                  close();
                  success(`${q} panels issued; on-hand is now ${onHand - q}`);
                }}
              >
                Confirm actual issue
              </Button>
            )}
            {modal === "supplier" && (
              <Button
                disabled={!reason.trim() || proposal === "confirmed"}
                onClick={() => {
                  setProposal("confirmed");
                  log(
                    "Recorded supplier confirmation",
                    "PP-26041",
                    "Material Planning",
                    "purchase-detail",
                    { effective: `${proposalQty} panels · 19 Nov`, reason },
                  );
                  notify(
                    "Supplier confirmation now counts as planned supply",
                    "SO-26041",
                    "Material Planning",
                    "requirement-detail",
                  );
                  close();
                  success("Supplier confirmation recorded once; on-hand unchanged");
                }}
              >
                Record confirmation
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (!signedIn) return Login();

  return (
    <div
      className={`app ${theme}`}
      key={lang}
      style={
        {
          "--text-scale": textSizeOptions.find((option) => option.value === textSize)?.scale || 1,
        } as React.CSSProperties
      }
    >
      <aside className="sidebar">
        <button
          className="brand"
          aria-label={lang === "vi" ? "Koda · Về Tổng quan" : "Koda · Go to Dashboard"}
          onClick={() => navigate("dashboard")}
        >
          <span className="koda-wordmark" aria-hidden="true">
            KODΛ
          </span>
          <small>
            {lang === "vi" ? "KodaFlow · Không gian vận hành" : "KodaFlow · Operations workspace"}
          </small>
        </button>
        <div className="sample-chip">
          Demo <span /> Sample data
        </div>
        <nav>
          {visibleNavSections.map((section) => {
            const isAiDocumentSection = section.label === "AI Document Checking";
            const isMaterialPlanningSection = section.label === "Material Planning";
            const isCollapsible = isAiDocumentSection || isMaterialPlanningSection;
            const isExpanded = isAiDocumentSection
              ? aiDocumentMenuExpanded
              : isMaterialPlanningSection
                ? materialPlanningMenuExpanded
                : true;
            const toggleSection = () => {
              if (isAiDocumentSection) {
                setAiDocumentMenuExpanded((expanded) => !expanded);
              } else if (isMaterialPlanningSection) {
                setMaterialPlanningMenuExpanded((expanded) => !expanded);
              }
            };

            return (
              <div className="nav-section" key={section.label}>
                {section.label === "Support" && <div className="nav-divider" />}
                {isCollapsible && (
                  <button
                    type="button"
                    className="nav-parent"
                    aria-expanded={isExpanded}
                    onClick={toggleSection}
                  >
                    <Icon name={section.icon} />
                    <span>{tr(section.label)}</span>
                    <Icon name="chevron" size={14} />
                  </button>
                )}
                {isExpanded &&
                  (section.groups
                    ? section.groups.map((g: any) => (
                        <div key={g.label}>
                          <div className="nav-group-label">{tr(g.label)}</div>
                          {g.items.map((it: any) => (
                            <button
                              key={it[1]}
                              className={view === it[1] ? "active" : ""}
                              onClick={() => navigate(it[1])}
                            >
                              {tr(it[0])}
                            </button>
                          ))}
                        </div>
                      ))
                    : section.items.map((it: any) => (
                        <button
                          key={it[1]}
                          className={`${view === it[1] ? "active" : ""} ${section.label === "Dashboard" ? "root-link" : ""}`}
                          onClick={() => navigate(it[1])}
                        >
                          {section.label === "Dashboard" && <Icon name="home" />}
                          {section.label === "Support" && (
                            <Icon name={it[1] === "notifications" ? "bell" : "log"} />
                          )}
                          <span>{tr(it[0])}</span>
                          {it[1] === "notifications" && notices.some((n) => !n.read) && (
                            <em>{notices.filter((n) => !n.read).length}</em>
                          )}
                        </button>
                      )))}
              </div>
            );
          })}
        </nav>
        <button
          className={`settings-link ${view === "settings" ? "active" : ""}`}
          onClick={() => navigate("settings")}
        >
          <Icon name="gear" />
          <span>{tr("Settings")}</span>
        </button>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumbs">
            <button onClick={() => navigate("dashboard")}>{tr("Dashboard")}</button>
            {view !== "dashboard" && (
              <>
                <Icon name="chevron" size={13} />
                <span>{tr(titleMap[view])}</span>
              </>
            )}
          </div>
          <div className="top-actions">
            <div className="text-size-control">
              <button
                className="text-size-trigger"
                aria-label={lang === "vi" ? "Cỡ chữ" : "Text size"}
                aria-expanded={showTextSizeMenu}
                onClick={() => setShowTextSizeMenu((open) => !open)}
              >
                Aa
              </button>
              {showTextSizeMenu && (
                <div className="text-size-menu">
                  <b>{lang === "vi" ? "Cỡ chữ" : "Text size"}</b>
                  {textSizeOptions.map((option) => (
                    <button
                      className={textSize === option.value ? "selected" : ""}
                      onClick={() => {
                        setTextSize(option.value);
                        setShowTextSizeMenu(false);
                      }}
                      key={option.value}
                    >
                      <span>
                        {lang === "vi" ? viInterface[option.label] || option.label : option.label} (
                        {option.percent})
                      </span>
                      {textSize === option.value && <Icon name="check" size={14} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              className="language"
              onClick={() => {
                setShowTextSizeMenu(false);
                setLang((l) => (l === "en" ? "vi" : "en"));
              }}
            >
              {lang === "en" ? "EN" : "VI"}
              <Icon name="chevron" size={12} />
            </button>
            <button className="bell" onClick={() => navigate("notifications")}>
              <Icon name="bell" />
              {notices.some((n) => !n.read) && <i>{notices.filter((n) => !n.read).length}</i>}
            </button>
            <button className="user-menu" onClick={() => setModal("demo")}>
              <span className="avatar">{role === "Mr Lim" ? "ML" : role[0]}</span>
              <span>
                <b>{role}</b>
                <small>{roleInfo[role].split(" · ")[0]}</small>
              </span>
              <Icon name="chevron" size={13} />
            </button>
          </div>
        </header>
        <main>{render()}</main>
      </div>
      {toast && (
        <div className="toast">
          <Icon name="check" />
          <span>{toast}</span>
        </div>
      )}
      {ModalView()}
    </div>
  );
}

App.displayName = "KodaFlow";

export default App;
