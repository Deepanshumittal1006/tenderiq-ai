import {
  BidSynopsisOverrides,
  BidSynopsisRow,
  EligibilityResult,
  Tender,
} from "@/types/tender";
import { formatDateIST, formatINRFromLakhs } from "@/lib/formatters";

const NOT_MENTIONED = "Not mentioned";

function valOrNotMentioned(val: string | null | undefined): string {
  if (!val || !val.trim()) return NOT_MENTIONED;
  return val.trim();
}

export function buildBidSynopsisRows(
  tender: Tender,
  evaluation: EligibilityResult,
  preparedBy: string,
  overrides?: BidSynopsisOverrides
): BidSynopsisRow[] {
  const sf = tender.synopsisFields ?? {};
  const req = tender.requirements;

  const estValue =
    tender.estimatedValueLakhs === null
      ? NOT_MENTIONED
      : formatINRFromLakhs(tender.estimatedValueLakhs);

  const emdAmount =
    req.emdAmountLakhs === null
      ? NOT_MENTIONED
      : req.emdAmountLakhs === 0
        ? "₹0 / Exempted"
        : formatINRFromLakhs(req.emdAmountLakhs);

  const pubDate = tender.publishedDate
    ? formatDateIST(tender.publishedDate)
    : NOT_MENTIONED;

  const endDate = tender.deadlineDate
    ? formatDateIST(tender.deadlineDate)
    : NOT_MENTIONED;

  const preBidDefault = tender.preBidDate
    ? formatDateIST(tender.preBidDate)
    : NOT_MENTIONED;

  const latestCorrigendumDate =
    tender.updates.length > 0
      ? formatDateIST(tender.updates[tender.updates.length - 1].date)
      : NOT_MENTIONED;

  const boqSummary =
    tender.boq.length > 0
      ? tender.boq
          .map((b) => `${b.itemName} (${b.qty} ${b.unit})`)
          .join("; ")
      : NOT_MENTIONED;

  const defaultConclusion = evaluation.eligibleToBid
    ? `Eligible (${evaluation.classification} — ${evaluation.classificationLabel}). ${evaluation.headlineVerdict}`
    : evaluation.classification === "S6"
      ? `Subject to Pre-Bid Clarification (S6). ${evaluation.headlineVerdict}`
      : `Not Eligible (${evaluation.classification}). ${evaluation.headlineVerdict}`;

  const defaultHurdles =
    evaluation.complianceGaps.length > 0
      ? evaluation.complianceGaps.join(" | ")
      : "No major compliance hurdles identified";

  const winningVal =
    overrides?.winningPercent !== undefined
      ? `${Math.max(0, Math.min(100, overrides.winningPercent))}%`
      : `${evaluation.readinessScore}%`;

  const remarksVal = valOrNotMentioned(
    overrides?.remarks !== undefined ? overrides.remarks : sf.remarksSuggestions
  );

  const rawRows: Omit<BidSynopsisRow, "sNo">[] = [
    {
      key: "tenderNo",
      label: "Tender No",
      detail: valOrNotMentioned(
        tender.tenderNumber === "Not Mentioned" ? null : tender.tenderNumber
      ),
    },
    {
      key: "projectName",
      label: "Project Name",
      detail: valOrNotMentioned(tender.title),
    },
    {
      key: "scopeOfWorkBrief",
      label: "Scope of Work (In Brief)",
      detail: valOrNotMentioned(
        tender.scopeOfWorkBrief ?? sf.scopeOfWorkBrief ?? null
      ),
    },
    {
      key: "tenderType",
      label: "Tender Type",
      detail: valOrNotMentioned(sf.tenderType),
    },
    {
      key: "tenderIssuingAuthority",
      label: "Tender Issuing Authority",
      detail: valOrNotMentioned(sf.tenderIssuingAuthority ?? tender.department),
    },
    {
      key: "region",
      label: "Region",
      detail: valOrNotMentioned(sf.region ?? tender.state),
    },
    {
      key: "location",
      label: "Location",
      detail: valOrNotMentioned(tender.location),
    },
    {
      key: "department",
      label: "Department",
      detail: valOrNotMentioned(tender.department),
    },
    {
      key: "organisationName",
      label: "Organisation Name",
      detail: valOrNotMentioned(sf.organisationName ?? tender.department),
    },
    {
      key: "publishDate",
      label: "Publish Date",
      detail: pubDate,
    },
    {
      key: "bidSubmissionEndDate",
      label: "Bid Submission End Date",
      detail: endDate,
    },
    {
      key: "bidOpeningDate",
      label: "Bid Opening Date",
      detail: valOrNotMentioned(sf.bidOpeningDate),
    },
    {
      key: "itemCategory",
      label: "Item Category",
      detail: valOrNotMentioned(sf.itemCategory ?? tender.domain),
    },
    {
      key: "estimatedProjectValue",
      label: "Estimated Project Value",
      detail: estValue,
    },
    {
      key: "emdAmount",
      label: "EMD Amount",
      detail: emdAmount,
    },
    {
      key: "emdInFavour",
      label: "EMD In Favour",
      detail: valOrNotMentioned(sf.emdInFavour),
    },
    {
      key: "emdValidity",
      label: "EMD Validity",
      detail: valOrNotMentioned(sf.emdValidity),
    },
    {
      key: "evaluationMethod",
      label: "Evaluation Method",
      detail: valOrNotMentioned(sf.evaluationMethod),
    },
    {
      key: "eTenderFee",
      label: "E-Tender Fee with tax",
      detail: valOrNotMentioned(sf.eTenderFeeWithTax),
    },
    {
      key: "paymentModeOfEmd",
      label: "Payment Mode of EMD",
      detail: valOrNotMentioned(sf.paymentModeOfEmd),
    },
    {
      key: "bankGuarantee",
      label: "Bank Guarantee",
      detail: valOrNotMentioned(sf.bankGuarantee),
    },
    {
      key: "consortium",
      label: "Consortium",
      detail: valOrNotMentioned(sf.consortium),
    },
    {
      key: "preBidMeeting",
      label: "Pre-Bid Meeting Date & time",
      detail: valOrNotMentioned(sf.preBidMeetingDateTime ?? (preBidDefault === NOT_MENTIONED ? null : preBidDefault)),
    },
    {
      key: "corrigendumDate",
      label: "Corrigendum Date",
      detail: valOrNotMentioned(sf.corrigendumDate ?? (latestCorrigendumDate === NOT_MENTIONED ? null : latestCorrigendumDate)),
    },
    {
      key: "lastDateTechnicalQuery",
      label: "Last Date of Technical Query",
      detail: valOrNotMentioned(sf.lastDateOfTechnicalQuery),
    },
    {
      key: "contactDetails",
      label: "Contact Details",
      detail: valOrNotMentioned(sf.contactDetails),
    },
    {
      key: "tenderSubmissionMode",
      label: "Tender Submission (on/off line)",
      detail: valOrNotMentioned(sf.tenderSubmissionMode),
    },
    {
      key: "emdExemption",
      label: "EMD Exemption",
      detail: valOrNotMentioned(sf.emdExemption),
    },
    {
      key: "pbg",
      label: "PBG (%, Amount, Duration)",
      detail: valOrNotMentioned(sf.pbgDetails),
    },
    {
      key: "jvAllowed",
      label: "JV Allowed or Not",
      detail: valOrNotMentioned(sf.jvAllowedOrNot),
    },
    {
      key: "eligibilityTechnical",
      label: "Eligibility Criteria — Technical Capability / Experience",
      detail: valOrNotMentioned(sf.eligibilityTechnical),
    },
    {
      key: "eligibilityFinancial",
      label: "Eligibility Criteria — Financial PQ Criteria",
      detail: valOrNotMentioned(sf.eligibilityFinancial),
    },
    {
      key: "deliveryTimelines",
      label: "Delivery timelines (Delivery & Installation & Commissioning)",
      detail: valOrNotMentioned(sf.deliveryTimelines),
    },
    {
      key: "paymentTerms",
      label: "Payment Terms",
      detail: valOrNotMentioned(sf.paymentTerms),
    },
    {
      key: "qcbs",
      label: "QCBS (if any)",
      detail: valOrNotMentioned(sf.qcbs),
    },
    {
      key: "msePreference",
      label: "MSE Preference (Y/N)",
      detail: valOrNotMentioned(sf.msePreference),
    },
    {
      key: "reservedForMii",
      label: "Reserved for Make In India products",
      detail: valOrNotMentioned(sf.reservedForMii),
    },
    {
      key: "miiPreference",
      label: "MII Preference (Y/N)",
      detail: valOrNotMentioned(sf.miiPreference),
    },
    {
      key: "msmeMseExemption",
      label: "MSME / MSE Exemption (State/Central)",
      detail: valOrNotMentioned(sf.msmeMseExemption),
    },
    {
      key: "arbitrationClause",
      label: "Arbitration clause",
      detail: valOrNotMentioned(sf.arbitrationClause),
    },
    {
      key: "terminationClause",
      label: "Termination Clause",
      detail: valOrNotMentioned(sf.terminationClause),
    },
    {
      key: "manpowerOm",
      label: "No of Manpower Mandatory or Optional During O&M",
      detail: valOrNotMentioned(sf.manpowerOm),
    },
    {
      key: "reverseAuction",
      label: "RA (Reverse Auction)",
      detail: valOrNotMentioned(sf.reverseAuction),
    },
    {
      key: "localContentPercent",
      label: "% of Local Content",
      detail: valOrNotMentioned(sf.localContentPercent),
    },
    {
      key: "warranty",
      label: "Warranty",
      detail: valOrNotMentioned(sf.warranty),
    },
    {
      key: "sla",
      label: "SLA (Service Level Agreement)",
      detail: valOrNotMentioned(sf.sla),
    },
    {
      key: "defectLiabilityPeriod",
      label: "Defect Liability Period",
      detail: valOrNotMentioned(sf.defectLiabilityPeriod),
    },
    {
      key: "liquidatedDamages",
      label: "Liquidated Damages Clause",
      detail: valOrNotMentioned(sf.liquidatedDamagesClause),
    },
    {
      key: "priceVariation",
      label: "Price variation",
      detail: valOrNotMentioned(sf.priceVariation),
    },
    {
      key: "penaltyClause",
      label: "Penalty Clause",
      detail: valOrNotMentioned(sf.penaltyClause),
    },
    {
      key: "hurdles",
      label: "Hurdles",
      detail: valOrNotMentioned(sf.hurdles ?? defaultHurdles),
    },
    {
      key: "permissionsRequired",
      label: "Permissions required (If Any)",
      detail: valOrNotMentioned(sf.permissionsRequired),
    },
    {
      key: "itemDetails",
      label: "Item Details",
      detail: valOrNotMentioned(sf.itemDetails ?? (boqSummary === NOT_MENTIONED ? null : boqSummary)),
    },
    {
      key: "remarksSuggestions",
      label: "Remark / Suggestions (IF ANY)",
      detail: remarksVal,
    },
    {
      key: "conclusion",
      label: "Conclusion (Eligible / Not Eligible)",
      detail: defaultConclusion,
    },
    {
      key: "preparedBy",
      label: "Prepared By",
      detail: valOrNotMentioned(preparedBy),
    },
    {
      key: "downloadedFrom",
      label: "Downloaded From",
      detail: valOrNotMentioned(
        sf.downloadedFrom ??
          tender.officialDocuments[0]?.sourcePortalUrl ??
          tender.portal
      ),
    },
    {
      key: "winningPercent",
      label: "Winning %",
      detail: winningVal,
    },
  ];

  return rawRows.map((row, idx) => ({
    sNo: idx + 1,
    ...row,
  }));
}
