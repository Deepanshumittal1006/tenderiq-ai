import { GapSeverity, ParameterId, PortalName } from "@/types/tender";

export interface PreBidQueryRow {
  srNo: number;
  clauseRef: string;
  rfpRequirement: string;
  issueConcern: string;
  requestedAmendment: string;
  policyReference: string;
}

export interface PreBidDraft {
  queries: PreBidQueryRow[];
  emailSubject: string;
  emailBody: string;
  source: "ai" | "deterministic";
  fallbackReason?: string;
}

export interface PreBidGapInput {
  parameterId?: ParameterId;
  parameter: string;
  severity: GapSeverity;
  requiredValue: string;
  companyValue: string;
  gapSummary: string;
  evidence: string;
  remediation: string;
}

export interface PreBidTenderInput {
  title: string;
  referenceId: string;
  portal: PortalName | string;
  department: string;
  submissionDeadline: string | null;
  briefSynopsis?: string;
  policyNotes?: string;
}

export interface PreBidCompanyInput {
  name: string;
  dpiitRecognized: boolean;
  dpiitNumber?: string;
  udyamRegistered: boolean;
  udyamNumber?: string;
  turnoverLakhs: number;
  yearsActive: number;
  certifications: string[];
}

export interface PreBidDraftInput {
  tender: PreBidTenderInput;
  eligibilityGaps: PreBidGapInput[];
  companyProfile: PreBidCompanyInput;
}

function inferPolicyReference(
  gap: PreBidGapInput,
  portal: string
): string {
  const param = gap.parameter.toLowerCase();
  const evidence = gap.evidence || "";
  if (/doe|20\.09\.2016|dpiit|gfr|mse|gem/i.test(evidence)) {
    return evidence;
  }
  if (
    param.includes("turnover") ||
    param.includes("work order") ||
    param.includes("dpiit") ||
    param.includes("mse")
  ) {
    return portal === "GeM"
      ? "DPIIT Startup Relaxation / Public Procurement Policy for MSEs Order 2012 / GeM GTC Relaxation Provisions"
      : "DoE OM 20.09.2016 (DPIIT Startup Relaxation) / Public Procurement Policy for MSEs Order 2012";
  }
  if (param.includes("emd") || param.includes("security")) {
    return "GFR 2017 Rule 170(i) & Rule 173(i) / Public Procurement Policy for MSEs Order 2012";
  }
  if (param.includes("conflicting") || param.includes("ambiguous")) {
    return "GFR 2017 Rule 173(i) (Transparency & Fair Competition) / DoE OM 20.09.2016";
  }
  if (portal === "GeM") {
    return "GeM GTC Relaxation Provisions & GFR 2017 Rule 173(i)";
  }
  return "GFR 2017 Rule 173(i) (as applicable)";
}

function buildPoliteAmendment(gap: PreBidGapInput): string {
  const param = gap.parameter.toLowerCase();
  if (param.includes("ai deep analysis")) {
    return "Kindly confirm the complete Pre-Qualification (PQ) criteria and whether DPIIT Startup / Udyam MSE relaxations apply to this tender.";
  }
  if (param.includes("turnover") || param.includes("work order")) {
    return "Kindly consider extending Startup/MSE relaxation on prior turnover and prior experience criteria as applicable, or clarify if consortium/OEM credentials are acceptable.";
  }
  if (param.includes("emd")) {
    return "Kindly clarify the exact EMD amount and kindly consider extending Bid Security / EMD exemption for DPIIT Startups and Udyam MSEs against a Bid Securing Declaration.";
  }
  if (param.includes("cert")) {
    return "Kindly clarify whether equivalent OEM certifications or post-award submission timelines can be considered for DPIIT Startups / MSEs without compromising technical quality.";
  }
  if (param.includes("oem")) {
    return "Kindly clarify whether authorized System Integrators / DPIIT Startups with a valid Manufacturer Authorization Form (MAF) from an approved OEM may participate.";
  }
  if (param.includes("office") || param.includes("state")) {
    return "Kindly consider allowing bidders to submit an undertaking to establish a local support office within 30 days of award instead of requiring pre-existing state presence at bid stage.";
  }
  if (param.includes("conflicting")) {
    return "Kindly issue a corrigendum harmonizing the conflicting PQ clause with the Startup/MSE exemption provisions enabled on the portal.";
  }
  return `Kindly review and clarify this requirement (${gap.remediation})`;
}

export function buildDeterministicPreBidDraft(
  input: PreBidDraftInput
): PreBidDraft {
  const { tender, eligibilityGaps, companyProfile } = input;
  const refLabel =
    tender.referenceId && tender.referenceId !== "Not Mentioned"
      ? tender.referenceId
      : "Not Mentioned";

  const queries: PreBidQueryRow[] = eligibilityGaps.map((gap, index) => ({
    srNo: index + 1,
    clauseRef:
      gap.evidence && gap.evidence !== "Not Mentioned"
        ? gap.evidence
        : "Not Mentioned (verify in RFP PDF)",
    rfpRequirement: gap.requiredValue || "Not Mentioned",
    issueConcern: gap.gapSummary,
    requestedAmendment: buildPoliteAmendment(gap),
    policyReference: inferPolicyReference(gap, tender.portal),
  }));

  const statusParts: string[] = [];
  if (companyProfile.dpiitRecognized) {
    statusParts.push(
      `DPIIT Recognized Startup${companyProfile.dpiitNumber ? ` (${companyProfile.dpiitNumber})` : ""}`
    );
  }
  if (companyProfile.udyamRegistered) {
    statusParts.push(
      `Udyam Registered MSE${companyProfile.udyamNumber ? ` (${companyProfile.udyamNumber})` : ""}`
    );
  }
  const standingLine =
    statusParts.length > 0 ? statusParts.join(" & ") : "Registered Bidder";

  const emailSubject = `Pre-Bid Clarification & Relaxation Request – ${refLabel !== "Not Mentioned" ? `${refLabel} – ` : ""}${tender.title}`;

  const bulletLines = queries
    .map(
      (q) =>
        `${q.srNo}. [${q.clauseRef}] ${q.issueConcern}\n   Requested Clarification / Amendment: ${q.requestedAmendment}`
    )
    .join("\n\n");

  const emailBody = `To,
The Tender Inviting Authority,
${tender.department || "Concerned Department"}

Subject: Pre-Bid Clarification & Representation – ${tender.title} (Tender Ref: ${refLabel})

Respected Sir/Madam,

We, ${companyProfile.name} (${standingLine}), are keen to participate in the above-referenced tender published on ${tender.portal}${tender.submissionDeadline ? ` (Submission Deadline: ${tender.submissionDeadline})` : ""}.

Upon reviewing the tender terms, we respectfully request your kind clarification and consideration on the following points to enable wider competitive participation:

${bulletLines}

We remain committed to full technical and delivery compliance under the RFP terms and request you to kindly consider extending applicable exemptions/clarifications via a pre-bid corrigendum.

Thanking you,

Yours faithfully,
[Insert Name / Designation / Phone]
${companyProfile.name}
(${standingLine})`;

  return {
    queries,
    emailSubject,
    emailBody,
    source: "deterministic",
  };
}
