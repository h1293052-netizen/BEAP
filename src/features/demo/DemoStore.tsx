/**
 * The prototype's App() state, derived values and handlers, moved as one store
 * for the Demo workspace. Pages read it with useDemo().
 */
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  accessTooltipKey,
  canAccess,
  pathFor,
  personaForRole,
  requiredRoleFor,
  roleLabels,
  viewForPath,
  viewPaths,
  type Persona,
  type View,
} from "../../app/access";
import { useAuth } from "../../auth/AuthProvider";
import { fieldLabel } from "../../domain/clarification";
import {
  availableStock,
  grossRequirement,
  isValidManualRatePct,
  shortageGap,
  usageWastageRate,
} from "../../domain/planning";
import { nearMissKind } from "../../domain/sku";
import { translateInterfaceText, useT } from "../../i18n";
import { en } from "../../i18n/en";
import { vi } from "../../i18n/vi";
import { viInterface } from "../../i18n/viInterface";
import { supabase } from "../../lib/supabase";
import { usePreferences } from "../../prefs/PreferencesProvider";
import { Icon, useToast } from "../../ui";
import { logAction } from "../audit/api";
import { notify as sendNotice } from "../notifications/api";
import {
  clarificationDraft,
  createInitialExtractionState,
  demoDateLabel,
  documents,
  initialAudit,
  initialDocumentTypes,
  initialHandwrittenSlips,
  initialNotices,
  initialRequisitions,
  issues,
  kodaProductCodes,
  lowConfidenceFields,
  documentSamples,
  roleInfo,
  type Audit,
  type ExtractionField,
  type HandwrittenSlip,
  type Modal,
  type Notice,
  type RequisitionRecord,
  type ResolutionRecord,
  type Scenario,
} from "./data";

function useDemoState() {
  const { profile } = useAuth();
  const { lang, theme, textSize } = usePreferences();
  const t = useT();
  const toast = useToast();
  const routerNavigate = useNavigate();
  const location = useLocation();
  const appRole = profile?.role ?? "shipping_staff";
  // Admins have no demo persona; the prototype's default user stands in.
  const role: Persona = appRole === "admin" ? "Grace" : personaForRole[appRole];
  const view: View = viewForPath(location.pathname) ?? "dashboard";
  const [scenario, setScenario] = useState<Scenario>("Baseline");
  const [modal, setModal] = useState<Modal>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [extractionState, setExtractionState] = useState(createInitialExtractionState);
  const [selectedDocument, setSelectedDocument] = useState("CI-1024");
  const [selectedExtractionField, setSelectedExtractionField] = useState("invoiceDate");
  const [extractionEditValue, setExtractionEditValue] = useState("18/11/2026");
  const [extractionEditReason, setExtractionEditReason] = useState("");
  const [resolved, setResolved] = useState<Record<string, boolean>>({});
  const [resolutionRecords, setResolutionRecords] = useState<Record<string, ResolutionRecord>>({});
  const [clarifications, setClarifications] = useState<Record<string, string>>({});
  const [issueId, setIssueIdState] = useState("qty");
  const [verifiedValue, setVerifiedValue] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [showIssueOriginal, setShowIssueOriginal] = useState(false);
  const [resolveMode, setResolveMode] = useState<"correct" | "accept" | "ask">("correct");
  const [clarifyTo, setClarifyTo] = useState("");
  const [clarifySubject, setClarifySubject] = useState("");
  const [clarifyBody, setClarifyBody] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [lastCounted, setLastCounted] = useState("Lan · 18 Nov · 08:40 SGT");
  const [selectedMaterial, setSelectedMaterial] = useState("MAT-OAK-PNL");
  const [selectedRequirementOrder, setSelectedRequirementOrderState] = useState("SO-26041");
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
  const [selectedRequisitionId, setSelectedRequisitionIdState] = useState("MR-26010");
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

  // Detail routes carry the current selection in the URL. These setters write
  // through to a ref so a handler can select and navigate in the same tick.
  const selection = useRef({
    issueId,
    requirementOrder: selectedRequirementOrder,
    requisitionId: selectedRequisitionId,
  });
  const setIssueId = (id: string) => {
    selection.current.issueId = id;
    setIssueIdState(id);
  };
  const setSelectedRequirementOrder = (id: string) => {
    selection.current.requirementOrder = id;
    setSelectedRequirementOrderState(id);
  };
  const setSelectedRequisitionId = (id: string) => {
    selection.current.requisitionId = id;
    setSelectedRequisitionIdState(id);
  };

  const tr = (s: string) => (lang === "vi" ? vi : en)[s] || s;
  const ui = (s: string) => (lang === "vi" ? viInterface[s] || vi[s] : en[s]) || s;
  const available = availableStock(onHand, 20);
  const activeRate = approvedWasteRates["MAT-OAK-PNL"] * 100;
  const gross = grossRequirement(160, activeRate / 100);
  const supplierSupply = proposal === "confirmed" ? proposalQty : 0;
  const gap = shortageGap(gross, available, supplierSupply);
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
  const usageRate = Math.round(usageWastageRate(usageRecords) * 100);
  const suggestedGross = grossRequirement(160, usageRate / 100);
  const suggestedGap = shortageGap(suggestedGross, available, supplierSupply);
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
  const manualRateValid = isValidManualRatePct(manualWasteRate);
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
  /** Toast for a failed background save. `message` is an i18n key: ToastProvider translates every toast. */
  const failed = (message: string) => () => toast.show(message);
  const notify = (issue: string, object: string, source: string, to: View) => {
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
    sendNotice({ source, object, issue, view: to }).catch(failed("Could not send the notification."));
  };
  const log = (
    action: string,
    object: string,
    feature: string,
    to: View,
    extra: Partial<Audit> = {},
  ) => {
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
    logAction({
      feature,
      object,
      action,
      original: extra.original,
      effective: extra.effective,
      reason: extra.reason,
      view: to,
    }).catch(failed("Could not save to the audit log."));
  };
  const canAccessView = (target: View) => canAccess(appRole, target);
  const accessTooltip = (target: View) =>
    t(accessTooltipKey, { role: t(roleLabels[requiredRoleFor(target)]) });
  const success = (s: string) => toast.show(lang === "vi" ? translateInterfaceText(s) : s);

  const pathForView = (v: View) =>
    pathFor(v, {
      issueId: selection.current.issueId,
      orderRef: v === "approval-detail" ? "SO-1024" : selection.current.requirementOrder,
      materialId: "MAT-OAK-PNL",
      requisitionId: selection.current.requisitionId,
    });
  // Paths reached through navigate()/setView(); any other route change (sidebar,
  // Back button) resets the search box and filter as the prototype's navigate() did.
  const storeNavigation = useRef<string | null>(null);
  const go = (v: View) => {
    const path = pathForView(v);
    storeNavigation.current = path;
    routerNavigate(path);
  };
  const setView = (v: View) => go(v);
  const navigate = (v: View) => {
    go(v);
    setSearch("");
    setFilter("All");
  };
  useEffect(() => {
    if (storeNavigation.current === location.pathname) {
      storeNavigation.current = null;
      return;
    }
    storeNavigation.current = null;
    setSearch("");
    setFilter("All");
  }, [location.pathname]);
  // On a detail route, keep the address in step with the selection (and replace an
  // unknown id in a pasted address with the current one).
  useEffect(() => {
    if (!viewPaths[view].includes(":")) return;
    const path = pathForView(view);
    if (path === location.pathname) return;
    storeNavigation.current = path;
    routerNavigate(path, { replace: true });
  });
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
  /** Loads a preset into this session's sample state only (ruling R17). */
  const applyScenario = (preset: Scenario) => reset(preset);
  /**
   * The explicit "Reset sample data" confirm: restores the session's sample state
   * and the shared demo workspace's audit log and notifications in the database.
   */
  const resetDemo = () => {
    reset();
    const resetFailed = failed("Could not reset the shared demo history.");
    void supabase.rpc("reset_demo_workspace").then(({ error }) => {
      if (error) resetFailed();
    }, resetFailed);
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
  const openOrderHistory = (orderId: string) =>
    routerNavigate(`${pathFor("audit")}?object=${encodeURIComponent(orderId)}`);
  const openRequirement = (orderId: string, origin: View) => {
    setSelectedRequirementOrder(orderId);
    setRequirementOrigin(origin);
    setView("requirement-detail");
  };
  const businessAction = (message: string) => (
    <div className="restriction">
      <Icon name="alert" size={16} />
      {message}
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
    import: "",
  };

  return {
    scenario,
    setScenario,
    modal,
    setModal,
    search,
    setSearch,
    filter,
    setFilter,
    extractionState,
    setExtractionState,
    selectedDocument,
    setSelectedDocument,
    selectedExtractionField,
    setSelectedExtractionField,
    extractionEditValue,
    setExtractionEditValue,
    extractionEditReason,
    setExtractionEditReason,
    resolved,
    setResolved,
    resolutionRecords,
    setResolutionRecords,
    clarifications,
    setClarifications,
    issueId,
    verifiedValue,
    setVerifiedValue,
    evidenceNote,
    setEvidenceNote,
    showIssueOriginal,
    setShowIssueOriginal,
    resolveMode,
    setResolveMode,
    clarifyTo,
    setClarifyTo,
    clarifySubject,
    setClarifySubject,
    clarifyBody,
    setClarifyBody,
    decisionNote,
    setDecisionNote,
    lastCounted,
    setLastCounted,
    selectedMaterial,
    setSelectedMaterial,
    selectedRequirementOrder,
    requirementOrigin,
    setRequirementOrigin,
    approval,
    setApproval,
    wasteApproved,
    setWasteApproved,
    selectedWastageMaterial,
    setSelectedWastageMaterial,
    manualWasteRate,
    setManualWasteRate,
    draftWasteRates,
    setDraftWasteRates,
    approvedWasteRates,
    setApprovedWasteRates,
    needsRecalc,
    setNeedsRecalc,
    recalced,
    setRecalced,
    onHand,
    setOnHand,
    proposal,
    setProposal,
    proposalQty,
    setProposalQty,
    priorityWeights,
    setPriorityWeights,
    priorityReason,
    setPriorityReason,
    requisitions,
    setRequisitions,
    handwrittenSlips,
    setHandwrittenSlips,
    selectedRequisitionId,
    shortageView,
    setShortageView,
    readinessQty,
    setReadinessQty,
    readinessReview,
    setReadinessReview,
    notices,
    setNotices,
    audits,
    setAudits,
    reason,
    setReason,
    count,
    setCount,
    issueQty,
    setIssueQty,
    usageInputDraft,
    setUsageInputDraft,
    usageNetDraft,
    setUsageNetDraft,
    uploadStatus,
    setUploadStatus,
    readingPhase,
    setReadingPhase,
    documentTypes,
    setDocumentTypes,
    selectedUploadDocumentIds,
    setSelectedUploadDocumentIds,
    scenarioFilesAdded,
    setScenarioFilesAdded,
    resolvedUploadErrors,
    setResolvedUploadErrors,
    duplicateUpload,
    setDuplicateUpload,
    readingSummaryVisible,
    setReadingSummaryVisible,
    dnTranslationMode,
    setDnTranslationMode,
    sentToCrosscheck,
    setSentToCrosscheck,
    usageRecords,
    setUsageRecords,
    appRole,
    role,
    view,
    uploadInputRef,
    setIssueId,
    setSelectedRequirementOrder,
    setSelectedRequisitionId,
    tr,
    ui,
    available,
    activeRate,
    gross,
    supplierSupply,
    gap,
    proposalQuantityValid,
    scenarioHasNoFiles,
    scenarioMissingBillOfLading,
    scenarioMissingCommercialInvoice,
    activeDocumentIds,
    commercialInvoiceMissing,
    missingDocument,
    fieldConfidence,
    confidencePercent,
    documentConfidencePercent,
    fieldReviewReason,
    extractionBlockers,
    extractionPending,
    extractionConfirmed,
    activeIssues,
    resolvedCount,
    openIssueCount,
    allResolved,
    hasAllDocuments,
    hasMatchedOrder,
    hasOpenClarifications,
    shipmentReady,
    docOpen,
    dashboardDocLine,
    usageTotals,
    usageRate,
    suggestedGross,
    suggestedGap,
    wastageMaterials,
    selectedWastage,
    selectedEvidenceCount,
    selectedApprovedRate,
    manualRateNumber,
    manualRateValid,
    freshness,
    selectedRequisition,
    req,
    updateSelectedRequisition,
    createNewRequisition,
    canApproveDoc,
    canPlan,
    canApprovePlan,
    canWarehouse,
    notify,
    log,
    canAccessView,
    accessTooltip,
    success,
    pathForView,
    setView,
    navigate,
    reset,
    applyScenario,
    resetDemo,
    resolveIssue,
    openIssue,
    issueStatusLabel,
    nearMissText,
    clearIssueClarification,
    acceptIssue,
    clarificationEmailText,
    copyClarificationEmail,
    markClarificationSent,
    openOrderHistory,
    openRequirement,
    businessAction,
    subtitles,
    lang,
    theme,
    textSize,
  };
}

export type DemoStore = ReturnType<typeof useDemoState>;

const DemoContext = createContext<DemoStore | null>(null);

/** Mount only for demo-workspace users. */
export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const value = useDemoState();
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoStore {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo must be used inside <DemoStoreProvider>");
  return value;
}

/** The demo store, or null outside the Demo workspace. */
export const useOptionalDemo = (): DemoStore | null => useContext(DemoContext);

/**
 * For a detail page: copies the route's `param` into the store when it names a
 * known record. The store replaces an unknown one with the current selection.
 */
export function useRouteSelection(
  param: string,
  isKnown: (value: string) => boolean,
  select: (value: string) => void,
) {
  const value = useParams()[param];
  useLayoutEffect(() => {
    if (value !== undefined && isKnown(value)) select(value);
    // Only a change of address should select; the callbacks are recreated every render.
  }, [value]);
}
