import { CompanyProfile, EligibilityResult, Tender } from "@/types/tender";
import {
  formatDateIST,
  formatINRFromLakhs,
  getTodayISTIso,
} from "@/lib/formatters";
import { getAverageTurnoverLakhs } from "@/lib/eligibility-engine";
import { escapeSafeCsvCell } from "@/lib/security/csv-sanitize";

export type BidDocType =
  | "compliance_matrix"
  | "exemption_undertaking"
  | "cover_letter";

export function generateComplianceMatrixText(
  tender: Tender,
  profile: CompanyProfile,
  result: EligibilityResult
): string {
  const lines: string[] = [
    `CLAUSE-BY-CLAUSE TECHNICAL & PQ COMPLIANCE MATRIX`,
    `============================================================`,
    `Tender ID:       ${tender.tenderNumber} (${tender.portal})`,
    `Tender Title:    ${tender.title}`,
    `Department:      ${tender.department}`,
    `Bidder Name:     ${profile.companyName} (${profile.entityType})`,
    `DPIIT / Udyam:   ${profile.dpiitRegistered ? profile.dpiitNumber : "N/A"} | ${profile.udyamRegistered ? profile.udyamNumber : "N/A"}`,
    `Classification:  ${result.classification} - ${result.classificationLabel} (Readiness: ${result.readinessScore}/100)`,
    ``,
    `1. PRE-QUALIFICATION & EXEMPTION COMPLIANCE`,
    `------------------------------------------------------------`,
  ];

  for (const param of result.parameters) {
    lines.push(
      `[${param.id}] ${param.name} | Status: ${param.status}${param.clauseRef ? ` | Ref: ${param.clauseRef} (Pg ${param.pageNumber ?? "-"})` : ""}`
    );
    lines.push(`     Response: ${param.summary}`);
  }

  lines.push(``);
  lines.push(`2. TENDER SPECIFIC CHECKLIST ITEMS`);
  lines.push(`------------------------------------------------------------`);
  if (tender.complianceChecklist.length === 0) {
    lines.push(
      `  No tender-specific checklist items extracted yet (run AI Deep Analysis or upload RFP PDF).`
    );
  } else {
    tender.complianceChecklist.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. [${item.clauseRef}] ${item.requirement}\n   Supporting Doc: ${item.documentRequired}\n   Bidder Status: COMPLIED / ATTACHED`
      );
    });
  }

  lines.push(``);
  lines.push(`3. BOQ TECHNICAL COMPLIANCE SUMMARY`);
  lines.push(`------------------------------------------------------------`);
  if (tender.boq.length === 0) {
    lines.push(
      `  No BOQ line items extracted yet (run AI Deep Analysis or upload RFP PDF).`
    );
  } else {
    tender.boq.forEach((b, idx) => {
      lines.push(
        `${idx + 1}. ${b.itemName} (${b.qty} ${b.unit}) — ${b.specSummary} -> COMPLIED`
      );
    });
  }

  return lines.join("\n");
}

export function generateComplianceMatrixCsv(
  tender: Tender,
  profile: CompanyProfile,
  result: EligibilityResult
): string {
  const headers = [
    "Section",
    "Reference / Clause",
    "Page #",
    "Parameter / Requirement",
    "Policy / Document Basis",
    "Compliance Status",
    "Bidder Remarks",
  ];

  const rows: string[][] = [
    [
      "Header",
      tender.tenderNumber,
      "-",
      tender.title,
      `${tender.portal} | ${tender.department}`,
      result.classification,
      `Bidder: ${profile.companyName} | Readiness: ${result.readinessScore}/100`,
    ],
  ];

  for (const param of result.parameters) {
    rows.push([
      "12-Parameter PQ",
      param.clauseRef ?? param.id,
      param.pageNumber ? String(param.pageNumber) : "-",
      param.name,
      param.policyRef ?? "RFP Standard Norm",
      param.status,
      param.summary,
    ]);
  }

  for (const item of tender.complianceChecklist) {
    rows.push([
      "RFP Checklist",
      item.clauseRef,
      "-",
      item.requirement,
      item.documentRequired,
      "TO BE ATTACHED",
      `Prepared for ${profile.companyName}`,
    ]);
  }

  for (const boqItem of tender.boq) {
    rows.push([
      "BOQ Compliance",
      boqItem.id,
      "-",
      `${boqItem.itemName} (${boqItem.qty} ${boqItem.unit})`,
      boqItem.specSummary,
      "COMPLIED",
      boqItem.preferredOem ? `Preferred OEM: ${boqItem.preferredOem}` : "Standard Spec",
    ]);
  }

  // UTF-8 BOM for clean Excel opening on Windows
  const csvBody = [
    headers.map(escapeSafeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeSafeCsvCell).join(",")),
  ].join("\r\n");

  return `\uFEFF${csvBody}`;
}

export function generateExemptionUndertakingText(
  tender: Tender,
  profile: CompanyProfile,
  result: EligibilityResult
): string {
  const avgTurnover = getAverageTurnoverLakhs(profile);
  const relevantClauses = result.evidenceClauses
    .filter((c) => c.status === "EXEMPT" || c.parameterId === "P2" || c.parameterId === "P3" || c.parameterId === "P6")
    .map(
      (c) =>
        `  - ${c.clauseRef} (Page ${c.pageNumber}): ${c.policyRef} — "${c.excerpt}"`
    )
    .join("\n");

  return `SELF-DECLARATION & UNDERTAKING FOR STARTUP / MSE RELAXATION & BID SECURITY
========================================================================
Date: ${formatDateIST(getTodayISTIso())}

To,
The Tender Inviting Authority,
${tender.department}
${tender.location}

Subject: Claim for Prior Turnover, Prior Experience & EMD Exemption under GoI Policy
Reference: Tender ID ${tender.tenderNumber} (${tender.portal}) — "${tender.title}"

Respected Sir / Madam,

We, ${profile.companyName} (${profile.entityType}), incorporated on ${formatDateIST(profile.incorporationDate)}, hereby submit our bid against the above-referenced tender and respectfully claim applicable relaxations under Government of India procurement guidelines:

1. ENTITY RECOGNITION DETAILS
   - DPIIT Startup Recognition: ${profile.dpiitRegistered ? `YES — Certificate No. ${profile.dpiitNumber} (Sector: ${profile.dpiitSector})` : "Not Registered"}
   - Udyam / MSME Registration: ${profile.udyamRegistered ? `YES — Udyam No. ${profile.udyamNumber} (Category: ${profile.msmeCategory})` : "Not Registered"}
   - Make in India Class:       ${profile.miiClass} Local Supplier
   - 3-Year Avg. Turnover:      ${formatINRFromLakhs(avgTurnover)}

2. APPLICABLE POLICY & RFP CLAUSE BASIS
   In accordance with Department of Expenditure (DoE), Ministry of Finance OM No. F.20/2/2014-PPD(Pt.) dated 20.09.2016, GFR 2017 Rule 170(i) & Rule 173(i), DPIIT Gazette Notification G.S.R. 127(E), and Public Procurement Policy for MSEs Order 2012:
${relevantClauses || "  - Standard GFR Rule 170(i) & 173(i) Startup/MSE relaxation provisions."}

3. QUALITY & TECHNICAL COMMITMENT
   We confirm that while claiming prior turnover / prior experience relaxation where permitted, ${profile.companyName} fully complies with all technical specifications, delivery SLAs, and quality standards specified in the RFP BOQ.

4. BID SECURING DECLARATION (IN LIEU OF EMD: ${formatINRFromLakhs(tender.requirements.emdAmountLakhs)})
   We hereby accept that if we withdraw or modify our bid during the period of validity (${tender.requirements.bidValidityDays} days), or fail to sign the contract / submit Performance Security (${tender.requirements.pbgPercent}%) upon award, we may be suspended for a period as prescribed by ${tender.department} / ${tender.portal} norms.

Yours faithfully,

For ${profile.companyName}
Authorized Signatory
Name / Designation: Founder & Director (${profile.founderExperienceYears} yrs domain exp.)
Enclosures:
1. DPIIT Certificate / Udyam Certificate
2. Certificate of Incorporation
3. CA Turnover Certificate (FY23-24, FY24-25, FY25-26)
`;
}

export function generateCoverLetterText(
  tender: Tender,
  profile: CompanyProfile,
  result: EligibilityResult
): string {
  return `TECHNICAL BID COVER LETTER
============================================================
Date: ${formatDateIST(getTodayISTIso())}

To,
The Procurement Officer,
${tender.department}
${tender.location}

Subject: Submission of Technical & Commercial Bid for "${tender.title}"
Tender Ref: ${tender.tenderNumber} | Portal: ${tender.portal} | Est. Value: ${formatINRFromLakhs(tender.estimatedValueLakhs)}

Dear Sir / Madam,

With reference to the above-cited RFP published on ${formatDateIST(tender.publishedDate)} (Submission Deadline: ${formatDateIST(tender.deadlineDate)}), we, ${profile.companyName}, are pleased to submit our responsive Technical Bid for the complete scope of work and BOQ (${tender.boq.length} line items).

KEY BIDDER CREDENTIALS SUMMARY:
- Legal Entity:        ${profile.companyName} (${profile.entityType}, Inc. ${formatDateIST(profile.incorporationDate)})
- Startup / MSE:       ${profile.dpiitRegistered ? `DPIIT (${profile.dpiitNumber})` : "Non-DPIIT"} | ${profile.udyamRegistered ? `Udyam ${profile.msmeCategory} (${profile.udyamNumber})` : "Non-MSME"}
- Certifications:      ${profile.certifications.length > 0 ? profile.certifications.join(", ") : "Standard Commercial Compliance"}
- OEM Authorizations:  ${profile.oemPartnerships.length > 0 ? profile.oemPartnerships.join(", ") : "Direct / Open Standards"}
- Local Content:       ${profile.miiClass} Supplier
- Past Work Orders:    ${profile.workOrders.length} completed engagement(s)

ELIGIBILITY & BID READINESS SUMMARY (TenderIQ Verification):
- Qualification Mode:  ${result.classification} (${result.classificationLabel})
- Readiness Score:     ${result.readinessScore}/100
- EMD Compliance:      ${tender.requirements.emdWaiverAllowed && (profile.dpiitRegistered || profile.udyamRegistered) ? "Exempted (Bid Securing Declaration enclosed)" : `${formatINRFromLakhs(tender.requirements.emdAmountLakhs)} enclosed`}

We confirm that our bid remains valid for ${tender.requirements.bidValidityDays} days from the date of bid opening and that we have examined all corrigenda (${tender.updates.length} update(s) reviewed) without any unstated deviations.

Thanking you,

Yours sincerely,

Authorized Signatory
${profile.companyName}
`;
}

export function generateDocumentContent(
  docType: BidDocType,
  tender: Tender,
  profile: CompanyProfile,
  result: EligibilityResult
): string {
  switch (docType) {
    case "compliance_matrix":
      return generateComplianceMatrixText(tender, profile, result);
    case "exemption_undertaking":
      return generateExemptionUndertakingText(tender, profile, result);
    case "cover_letter":
      return generateCoverLetterText(tender, profile, result);
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildWordCompatibleHtml(title: string, plainText: string): string {
  const safeTitle = escapeHtml(title);
  const escaped = escapeHtml(plainText);
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.45; color: #0F172A; margin: 32px; }
  pre { font-family: Calibri, Arial, sans-serif; white-space: pre-wrap; margin: 0; }
</style>
</head>
<body>
<pre>${escaped}</pre>
</body>
</html>`;
}
