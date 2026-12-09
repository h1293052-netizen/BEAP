/**
 * The prototype's sample data (moved from the original App.tsx constants).
 * The planning and document screens run on this in-memory data in the Demo workspace.
 */
import type { Persona, View } from "../../app/access";
import { clarificationDraft as buildClarificationDraft } from "../../domain/clarification";
import { isValidExtractionDate as isValidDate } from "../../domain/dates";

export type Scenario =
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
export type Modal =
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
export type Audit = {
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
export type Notice = {
  id: number;
  source: string;
  object: string;
  issue: string;
  time: string;
  read: boolean;
  view: View;
};
export type ExtractionField = {
  key: string;
  label: string;
  sourceLabel: string;
  original: string;
  required?: boolean;
  present?: boolean;
  confidence?: "High" | "Review";
  reviewReason?: string;
};
export type ExtractionDocument = {
  title: string;
  language: string;
  fields: ExtractionField[];
};
export type ExtractionFieldState = {
  value: string;
  confirmed: boolean;
  original: string;
  modified?: boolean;
  reason?: string;
  actor?: string;
  time?: string;
};
export type ResolutionRecord = {
  effective: string;
  reason: string;
  evidence: string;
  actor: string;
  time: string;
  accepted?: boolean;
};
export type RequisitionRecord = {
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
export type HandwrittenSlip = {
  id: string;
  workOrder: string;
  material: string;
  quantity: number | "";
  confidence: number;
  unreadable?: boolean;
};


export const planningLeadTimes: Record<string, number> = {
  "MAT-OAK-PNL": 90,
  "MAT-STEEL-KIT": 7,
  "MAT-FABRIC": 150,
};
export const planningOrderBy: Record<string, string> = {
  "MAT-OAK-PNL": "22 Aug 2026",
  "MAT-STEEL-KIT": "15 Nov 2026",
  "MAT-FABRIC": "27 Jun 2026",
};
export const initialHandwrittenSlips: HandwrittenSlip[] = [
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

export const roleInfo: Record<Persona, string> = {
  Grace: "Shipping staff · document maker",
  "Mr Lim": "Shipping head · document checker",
  Minh: "Production planner",
  Mai: "Planning supervisor",
  Lan: "Warehouse staff",
};

export const scenarios: Scenario[] = [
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
export const documents = [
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
export const detectedDocumentTypes = [
  "Commercial invoice",
  "Packing list",
  "Bill of lading",
  "Delivery note · Vietnamese",
];
export const initialDocumentTypes: Record<string, string> = {
  "CI-1024": "Commercial invoice",
  "PL-1024": "Packing list",
  "BL-1024": "Bill of lading",
  "DN-1024": "Delivery note · Vietnamese",
};
export const shipmentFileNames: Record<string, string> = {
  "CI-1024": "CI-1024.xlsx",
  "PL-1024": "PL-1024.pdf",
  "BL-1024": "BL-1024.jpg",
  "DN-1024": "DN-1024.pdf",
};
export const documentSamples: Record<string, ExtractionDocument> = {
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
export const lowConfidenceFields: Record<string, string[]> = {
  "CI-1024": ["invoiceDate"],
  "PL-1024": ["quantity"],
  "BL-1024": ["destination"],
  "DN-1024": ["sku"],
};
export const createInitialExtractionState = (_lowConfidence = false) =>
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
export const extractionDateLabels = new Set([
  "Invoice date",
  "Delivery note date",
  "Packing date",
  "Issue date",
]);
/** The demo's "today" (18 Nov 2026), used to bound extracted dates. */
export const DEMO_TODAY = new Date(Date.UTC(2026, 10, 18));
export const isValidExtractionDate = (value: string) => isValidDate(value, DEMO_TODAY);
export const issues = [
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
export const kodaProductCodes = ["DT-OAK-180", "CH-OAK-45", "BN-OAK-120"];
export const clarificationRecipients = [
  { value: "Freight forwarder · ops@nordicfreight.demo", docs: ["BL-1024"] },
  { value: "Vietnam factory team · factory-vn@kodaflow.demo", docs: ["PL-1024", "DN-1024"] },
  { value: "Customer A · purchasing@customer-a.demo", docs: ["CI-1024"] },
];
export type DemoIssue = (typeof issues)[number];
export const clarificationDraft = (issue: DemoIssue) =>
  buildClarificationDraft(issue, {
    orderRef: "SO-1024",
    customer: "Customer A",
    sender: "Grace",
    recipients: clarificationRecipients,
  });
export const DEMO_DATE = new Date(Date.UTC(2026, 10, 18, 4, 0, 0));
export const demoDateLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Singapore",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(DEMO_DATE);
export const demoDataDateLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Singapore",
  day: "numeric",
  month: "short",
  year: "numeric",
}).format(DEMO_DATE);
export const auditTimeValue = (value: string) => {
  const match = value.match(/18 Nov 2026 · (\d{2}):(\d{2}) SGT/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
};
export const initialNotices: Notice[] = [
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
export const initialAudit: Audit[] = [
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
export const initialRequisitions: RequisitionRecord[] = [
  {
    id: "MR-26010",
    workOrder: "WO-26010",
    material: "MAT-OAK-PNL",
    quantity: 50,
    purpose: "WO-26010 production issue",
    status: "draft",
  },
];
