import {
  ClassificationCode,
  CompanyProfile,
  EligibilityResult,
  ParameterEvaluation,
  ScoreBreakdown,
  Tender,
} from "@/types/tender";
import {
  CLASSIFICATION_META,
  formatINRFromLakhs,
  getCompanyAgeYears,
  getDaysRemaining,
} from "@/lib/formatters";

export function getAverageTurnoverLakhs(profile: CompanyProfile): number {
  const sum =
    (profile.turnoverFy2324Lakhs || 0) +
    (profile.turnoverFy2425Lakhs || 0) +
    (profile.turnoverFy2526Lakhs || 0);
  return Number((sum / 3).toFixed(2));
}

export function evaluateTenderEligibility(
  tender: Tender,
  profile: CompanyProfile
): EligibilityResult {
  const req = tender.requirements;
  const companyAge = getCompanyAgeYears(profile.incorporationDate);
  const avgTurnover = getAverageTurnoverLakhs(profile);
  const daysLeft = getDaysRemaining(tender.deadlineDate);

  const isActiveDpiit = profile.dpiitRegistered && companyAge <= 10;
  // Under GoI Public Procurement Policy for MSEs (2012), Micro & Small get MSE benefits (not Medium)
  const isActiveMse =
    profile.udyamRegistered &&
    (profile.msmeCategory === "Micro" || profile.msmeCategory === "Small");
  const hasRelaxationStanding = isActiveDpiit || isActiveMse;

  const matchingOems = profile.oemPartnerships.filter((o) =>
    req.acceptedOems.includes(o)
  );

  // Helper to attach clause metadata if tender defined one for a parameter
  const findClause = (paramId: ParameterEvaluation["id"]) =>
    tender.clauses.find((c) => c.parameterId === paramId);

  // P1: Entity Legal & Age Eligibility
  const p1Clause = findClause("P1");
  const p1Status: ParameterEvaluation["status"] =
    isActiveDpiit || isActiveMse ? "PASS" : "CONDITIONAL";
  const p1Summary = isActiveDpiit
    ? `Active DPIIT Startup (${companyAge} yrs old, within 10-yr cap)${isActiveMse ? ` + Udyam ${profile.msmeCategory}` : ""}.`
    : isActiveMse
      ? `Valid Udyam ${profile.msmeCategory} Enterprise (${companyAge} yrs old).`
      : `Standard non-startup entity (${companyAge} yrs old); relaxation clauses inactive.`;

  // P2: Turnover Requirement & Waiver
  const p2Clause = findClause("P2");
  const meetsTurnoverDirectly = avgTurnover >= req.minAvgTurnoverLakhs;
  const eligibleForTurnoverWaiver =
    req.turnoverWaiverAllowed &&
    hasRelaxationStanding &&
    (!req.mseOnlyExemption || isActiveMse) &&
    (!req.requiresUdyamNicMatch || profile.udyamNicMatch || !req.mseOnlyExemption);

  let p2Status: ParameterEvaluation["status"] = "FAIL";
  let p2Summary = "";
  if (meetsTurnoverDirectly) {
    p2Status = "PASS";
    p2Summary = `3-yr avg turnover (${formatINRFromLakhs(avgTurnover)}) meets RFP threshold (${formatINRFromLakhs(req.minAvgTurnoverLakhs)}).`;
  } else if (eligibleForTurnoverWaiver) {
    p2Status = "EXEMPT";
    p2Summary = `Turnover gap (${formatINRFromLakhs(avgTurnover)} vs ${formatINRFromLakhs(req.minAvgTurnoverLakhs)}) waived under DPIIT/MSE relaxation.`;
  } else if (req.oemMafSupported && matchingOems.length > 0) {
    p2Status = "CONDITIONAL";
    p2Summary = `Bidder turnover (${formatINRFromLakhs(avgTurnover)}) bridged via ${matchingOems[0]} OEM credential backing.`;
  } else {
    p2Status = "FAIL";
    p2Summary = `Requires ${formatINRFromLakhs(req.minAvgTurnoverLakhs)} avg turnover; bidder has ${formatINRFromLakhs(avgTurnover)} and waiver is inapplicable.`;
  }

  // P3: Prior Experience / Work Order Waiver
  const p3Clause = findClause("P3");
  const qualifyingWOs = profile.workOrders.filter(
    (wo) => wo.valueLakhs >= req.minSingleWorkValueLakhs
  );
  const meetsExperienceDirectly =
    req.minSimilarWorkCount === 0 ||
    qualifyingWOs.length >= req.minSimilarWorkCount;

  const eligibleForExperienceWaiver =
    req.experienceWaiverAllowed &&
    hasRelaxationStanding &&
    (!req.mseOnlyExemption || isActiveMse) &&
    (!req.requiresUdyamNicMatch || profile.udyamNicMatch || !req.mseOnlyExemption);

  let p3Status: ParameterEvaluation["status"] = "FAIL";
  let p3Summary = "";
  if (meetsExperienceDirectly) {
    p3Status = "PASS";
    p3Summary =
      req.minSimilarWorkCount === 0
        ? "No prior Govt work orders mandated (POC/technical evaluation basis)."
        : `${qualifyingWOs.length} qualifying work order(s) meet the ${req.minSimilarWorkCount} × ${formatINRFromLakhs(req.minSingleWorkValueLakhs)} rule.`;
  } else if (eligibleForExperienceWaiver) {
    p3Status = "EXEMPT";
    p3Summary = `Prior experience (${req.minSimilarWorkCount} WOs ≥ ${formatINRFromLakhs(req.minSingleWorkValueLakhs)}) waived for Startup/MSE.`;
  } else if (req.oemMafSupported && matchingOems.length > 0) {
    p3Status = "CONDITIONAL";
    p3Summary = `Work order gap bridged via ${matchingOems[0]} OEM reference projects & MAF.`;
  } else {
    p3Status = "FAIL";
    p3Summary = `Needs ${req.minSimilarWorkCount} WO(s) ≥ ${formatINRFromLakhs(req.minSingleWorkValueLakhs)}; bidder has ${qualifyingWOs.length} and no applicable waiver.`;
  }

  // P4: Quality & Technical Baseline
  const p4Clause = findClause("P4");
  const missingCerts = req.mandatoryCerts.filter(
    (c) => !profile.certifications.includes(c)
  );
  const missingCertIn =
    req.requiresCertInEmpanelment &&
    !profile.certifications.includes("CERT-In Empanelled");

  let p4Status: ParameterEvaluation["status"] = "PASS";
  let p4Summary = "All mandatory quality & technical certifications satisfied.";
  if (missingCertIn) {
    p4Status = "FAIL";
    p4Summary =
      "Mandatory CERT-In empanelment missing; DoE OM 20.09.2016 does not waive statutory security empanelment.";
  } else if (missingCerts.length > 0) {
    if (req.certWaivableForStartup && hasRelaxationStanding) {
      p4Status = req.ambiguousClarificationNeeded ? "CONDITIONAL" : "EXEMPT";
      p4Summary = req.ambiguousClarificationNeeded
        ? `Missing ${missingCerts.join(", ")}; RFP wording is ambiguous on whether certification can be submitted post-award.`
        : `Missing ${missingCerts.join(", ")} relaxed at bid stage for DPIIT Startups.`;
    } else if (req.oemMafSupported && matchingOems.length > 0) {
      p4Status = "CONDITIONAL";
      p4Summary = `Bidder lacks ${missingCerts.join(", ")}; accepted via ${matchingOems[0]} OEM technical compliance.`;
    } else {
      p4Status = "FAIL";
      p4Summary = `Missing mandatory non-waivable certification(s): ${missingCerts.join(", ")}.`;
    }
  }

  // P5: Contradictory / Restrictive Clause Detection
  const p5Clause = findClause("P5");
  const needsRelaxation = !meetsTurnoverDirectly || !meetsExperienceDirectly || missingCerts.length > 0;
  let p5Status: ParameterEvaluation["status"] = "PASS";
  let p5Summary = "No contradictory PQ vs. exemption clauses detected across tender sections.";
  if (req.conflictingClauseDetected) {
    p5Status = needsRelaxation ? "CONDITIONAL" : "PASS";
    p5Summary = needsRelaxation
      ? req.conflictExplanation ||
        "Portal metadata enables Startup/MSE exemption, but ATC/Special Conditions contain a conflicting PQ clause."
      : "Conflicting ATC clause detected, but bidder meets full PQ criteria directly.";
  } else if (req.ambiguousClarificationNeeded) {
    p5Status = needsRelaxation ? "CONDITIONAL" : "PASS";
    p5Summary = needsRelaxation
      ? req.clarificationExplanation ||
        "Ambiguous timing on certification or local presence requires formal pre-bid clarification."
      : "Startup certification timing ambiguity does not affect bidder (all certs & PQ met directly).";
  }

  // P6: EMD / Bid Security Waiver
  const p6Clause = findClause("P6");
  let p6Status: ParameterEvaluation["status"] = "PASS";
  let p6Summary = "No EMD required (₹0).";
  if (req.emdAmountLakhs === null) {
    if (req.emdWaiverAllowed && (isActiveDpiit || isActiveMse)) {
      p6Status = "EXEMPT";
      p6Summary =
        "EMD amount not mentioned in this document; Startup/MSE EMD exemption applies under GFR 2017 Rule 170(i).";
    } else {
      p6Status = "CONDITIONAL";
      p6Summary =
        "EMD amount not mentioned in uploaded PDF; verify Bid Security terms in main NIT.";
    }
  } else if (req.emdAmountLakhs > 0) {
    if (req.emdWaiverAllowed && (isActiveDpiit || isActiveMse)) {
      p6Status = "EXEMPT";
      p6Summary = `EMD of ${formatINRFromLakhs(req.emdAmountLakhs)} waived under GFR 2017 Rule 170(i) (submit Bid Securing Declaration).`;
    } else {
      p6Status = "CONDITIONAL";
      p6Summary = `EMD of ${formatINRFromLakhs(req.emdAmountLakhs)} required via e-PBG / BG / DD.`;
    }
  }

  // P7: MSME vs. DPIIT Startup Scope
  const p7Clause = findClause("P7");
  let p7Status: ParameterEvaluation["status"] = "PASS";
  let p7Summary = "Entity scope aligns with tender relaxation rules.";
  if (req.mseOnlyExemption) {
    const validMseForTender =
      isActiveMse && (!req.requiresUdyamNicMatch || profile.udyamNicMatch);
    if (validMseForTender) {
      p7Status = "PASS";
      p7Summary = "Valid Udyam Micro/Small Enterprise with matching NIC activity code.";
    } else if (meetsTurnoverDirectly && meetsExperienceDirectly && missingCerts.length === 0) {
      p7Status = "PASS";
      p7Summary = "MSME-only relaxation inapplicable, but bidder qualifies as a standard general bidder.";
    } else {
      p7Status = "FAIL";
      p7Summary = isActiveDpiit && !isActiveMse
        ? "MSME-valid-but-Startup-invalid edge case: Tender grants waivers ONLY to Udyam Micro/Small units, excluding DPIIT-only Startups."
        : "Requires valid Udyam Micro/Small registration with matching NIC code for relaxation.";
    }
  } else if (req.turnoverWaiverAllowed || req.experienceWaiverAllowed) {
    p7Status = hasRelaxationStanding ? "PASS" : "CONDITIONAL";
    p7Summary = hasRelaxationStanding
      ? "Tender supports both DPIIT Startups and Udyam MSEs."
      : "Standard commercial bidder; Startup/MSE exemptions do not apply.";
  }

  // P8: OEM Authorization (MAF) & OEM-Only Gate
  const p8Clause = findClause("P8");
  let p8Status: ParameterEvaluation["status"] = "PASS";
  let p8Summary = "No restrictive OEM-only barrier.";
  if (req.oemOnlyTender) {
    if (profile.isOemManufacturer) {
      p8Status = "PASS";
      p8Summary = "Bidder is a registered OEM manufacturer eligible for direct OEM participation.";
    } else {
      p8Status = "FAIL";
      p8Summary =
        "Strictly OEM-only tender; System Integrators, authorized resellers, and Startups cannot participate.";
    }
  } else if (req.acceptedOems.length > 0) {
    if (matchingOems.length > 0) {
      p8Status = "PASS";
      p8Summary = `OEM partnership ready: ${matchingOems.join(", ")} (obtain tender-specific MAF).`;
    } else if (req.oemMafSupported) {
      p8Status = "FAIL";
      p8Summary = `Requires active OEM tie & MAF from: ${req.acceptedOems.join(", ")}.`;
    } else {
      p8Status = "CONDITIONAL";
      p8Summary = `Need tender-specific MAF from approved OEMs (${req.acceptedOems.join(", ")}).`;
    }
  }

  // P9: Make in India (MII) & Local Content
  const p9Clause = findClause("P9");
  let p9Status: ParameterEvaluation["status"] = "PASS";
  let p9Summary = "Make in India Class-I/II preference compatible.";
  if (req.requiresClassILocalContent) {
    if (profile.miiClass === "Class-I") {
      p9Status = "PASS";
      p9Summary = "Meets Class-I Local Supplier requirement (≥50% local content).";
    } else {
      p9Status = "CONDITIONAL";
      p9Summary = `RFP mandates Class-I Local Supplier; active profile is ${profile.miiClass}.`;
    }
  }

  // P10: Financial Solvency / Net Worth
  const p10Clause = findClause("P10");
  let p10Status: ParameterEvaluation["status"] = "PASS";
  let p10Summary = "Positive net worth check satisfied.";
  if (!profile.positiveNetWorth) {
    p10Status = "FAIL";
    p10Summary = "Negative net worth disqualifies bidder under financial solvency rules.";
  } else if (req.minNetWorthLakhs > 0 && profile.bankSolvencyLakhs < req.minNetWorthLakhs) {
    if (req.turnoverWaiverAllowed && hasRelaxationStanding) {
      p10Status = "EXEMPT";
      p10Summary = `Solvency/Net Worth threshold (${formatINRFromLakhs(req.minNetWorthLakhs)}) waived alongside Startup turnover exemption.`;
    } else {
      p10Status = "CONDITIONAL";
      p10Summary = `Requires ${formatINRFromLakhs(req.minNetWorthLakhs)} solvency certificate (current: ${formatINRFromLakhs(profile.bankSolvencyLakhs)}).`;
    }
  }

  // P11: Geographic / Local Office Presence
  const p11Clause = findClause("P11");
  let p11Status: ParameterEvaluation["status"] = "PASS";
  let p11Summary = "Pan-India remote / onsite delivery allowed.";
  if (req.requiredStateOffice) {
    if (profile.statePresence.includes(req.requiredStateOffice)) {
      p11Status = "PASS";
      p11Summary = `Existing operational presence in ${req.requiredStateOffice}.`;
    } else if (req.officePostAwardAllowed) {
      p11Status = "CONDITIONAL";
      p11Summary = `Office in ${req.requiredStateOffice} required within 30 days of award (undertaking needed).`;
    } else {
      p11Status = "FAIL";
      p11Summary = `Pre-existing registered office in ${req.requiredStateOffice} mandatory at bid stage.`;
    }
  }

  // P12: Timeline & Pre-Bid Window
  const p12Clause = findClause("P12");
  let p12Status: ParameterEvaluation["status"] = "PASS";
  let p12Summary = "Deadline not mentioned in uploaded PDF; verify closing date on portal.";
  if (daysLeft === null) {
    p12Status = "CONDITIONAL";
  } else if (daysLeft < 0) {
    p12Status = "FAIL";
    p12Summary = "Submission deadline has already passed (Closed).";
  } else if (daysLeft <= 5) {
    p12Status = "CONDITIONAL";
    p12Summary = `Closing soon (${daysLeft} days left); fast-track OEM MAF & undertakings.`;
  } else {
    p12Summary = req.preBidOpen
      ? `${daysLeft} days left; pre-bid clarification window is open.`
      : `${daysLeft} days remaining to submission deadline.`;
  }

  const parameters: ParameterEvaluation[] = [
    {
      id: "P1",
      name: "Entity Legal & Age Check",
      status: p1Status,
      summary: p1Summary,
      clauseRef: p1Clause?.clauseRef,
      pageNumber: p1Clause?.pageNumber,
      policyRef: p1Clause?.policyRef,
      excerpt: p1Clause?.excerpt,
    },
    {
      id: "P2",
      name: "Turnover Requirement & Waiver",
      status: p2Status,
      summary: p2Summary,
      clauseRef: p2Clause?.clauseRef,
      pageNumber: p2Clause?.pageNumber,
      policyRef: p2Clause?.policyRef,
      excerpt: p2Clause?.excerpt,
    },
    {
      id: "P3",
      name: "Prior Experience / WO Waiver",
      status: p3Status,
      summary: p3Summary,
      clauseRef: p3Clause?.clauseRef,
      pageNumber: p3Clause?.pageNumber,
      policyRef: p3Clause?.policyRef,
      excerpt: p3Clause?.excerpt,
    },
    {
      id: "P4",
      name: "Quality & Technical Baseline",
      status: p4Status,
      summary: p4Summary,
      clauseRef: p4Clause?.clauseRef,
      pageNumber: p4Clause?.pageNumber,
      policyRef: p4Clause?.policyRef,
      excerpt: p4Clause?.excerpt,
    },
    {
      id: "P5",
      name: "Contradictory Clause Scan",
      status: p5Status,
      summary: p5Summary,
      clauseRef: p5Clause?.clauseRef,
      pageNumber: p5Clause?.pageNumber,
      policyRef: p5Clause?.policyRef,
      excerpt: p5Clause?.excerpt,
    },
    {
      id: "P6",
      name: "EMD / Bid Security Exemption",
      status: p6Status,
      summary: p6Summary,
      clauseRef: p6Clause?.clauseRef,
      pageNumber: p6Clause?.pageNumber,
      policyRef: p6Clause?.policyRef,
      excerpt: p6Clause?.excerpt,
    },
    {
      id: "P7",
      name: "MSME vs. DPIIT Startup Scope",
      status: p7Status,
      summary: p7Summary,
      clauseRef: p7Clause?.clauseRef,
      pageNumber: p7Clause?.pageNumber,
      policyRef: p7Clause?.policyRef,
      excerpt: p7Clause?.excerpt,
    },
    {
      id: "P8",
      name: "OEM MAF & OEM-Only Gate",
      status: p8Status,
      summary: p8Summary,
      clauseRef: p8Clause?.clauseRef,
      pageNumber: p8Clause?.pageNumber,
      policyRef: p8Clause?.policyRef,
      excerpt: p8Clause?.excerpt,
    },
    {
      id: "P9",
      name: "Make in India Local Content",
      status: p9Status,
      summary: p9Summary,
      clauseRef: p9Clause?.clauseRef,
      pageNumber: p9Clause?.pageNumber,
      policyRef: p9Clause?.policyRef,
      excerpt: p9Clause?.excerpt,
    },
    {
      id: "P10",
      name: "Financial Solvency / Net Worth",
      status: p10Status,
      summary: p10Summary,
      clauseRef: p10Clause?.clauseRef,
      pageNumber: p10Clause?.pageNumber,
      policyRef: p10Clause?.policyRef,
      excerpt: p10Clause?.excerpt,
    },
    {
      id: "P11",
      name: "Local Office / State Presence",
      status: p11Status,
      summary: p11Summary,
      clauseRef: p11Clause?.clauseRef,
      pageNumber: p11Clause?.pageNumber,
      policyRef: p11Clause?.policyRef,
      excerpt: p11Clause?.excerpt,
    },
    {
      id: "P12",
      name: "Timeline & Pre-Bid Window",
      status: p12Status,
      summary: p12Summary,
      clauseRef: p12Clause?.clauseRef,
      pageNumber: p12Clause?.pageNumber,
      policyRef: p12Clause?.policyRef,
      excerpt: p12Clause?.excerpt,
    },
  ];

  // Determine S1-S7 Classification
  const hasHardFail =
    p2Status === "FAIL" ||
    p3Status === "FAIL" ||
    p4Status === "FAIL" ||
    p7Status === "FAIL" ||
    p8Status === "FAIL" ||
    p10Status === "FAIL" ||
    p11Status === "FAIL" ||
    p12Status === "FAIL";

  const usesOemBridge =
    req.oemMafSupported &&
    matchingOems.length > 0 &&
    (p2Status === "CONDITIONAL" ||
      p3Status === "CONDITIONAL" ||
      p4Status === "CONDITIONAL");

  let classification: ClassificationCode;
  if (hasHardFail) {
    classification = "S7";
  } else if (
    meetsTurnoverDirectly &&
    meetsExperienceDirectly &&
    missingCerts.length === 0 &&
    !missingCertIn &&
    !usesOemBridge &&
    !(req.ambiguousClarificationNeeded && p5Status === "CONDITIONAL")
  ) {
    classification = "S1";
  } else if (
    p5Status === "CONDITIONAL" &&
    (req.conflictingClauseDetected || req.ambiguousClarificationNeeded)
  ) {
    classification = "S6";
  } else if (usesOemBridge) {
    classification = "S5";
  } else if (p2Status === "EXEMPT" && p3Status === "EXEMPT") {
    classification = "S4";
  } else if (p3Status === "EXEMPT" && meetsTurnoverDirectly) {
    classification = "S2";
  } else if (p2Status === "EXEMPT" && meetsExperienceDirectly) {
    classification = "S3";
  } else {
    classification = "S1";
  }

  // Score Breakdown (0-100)
  let commercialPq = 0;
  if (p2Status === "PASS" && p3Status === "PASS") commercialPq = 30;
  else if (
    (p2Status === "PASS" || p2Status === "EXEMPT") &&
    (p3Status === "PASS" || p3Status === "EXEMPT")
  )
    commercialPq = 26;
  else if (usesOemBridge) commercialPq = 22;
  else if (p2Status === "FAIL" && p3Status === "FAIL") commercialPq = 4;
  else commercialPq = 10;

  let technicalCert = 0;
  if (p4Status === "PASS") technicalCert = 25;
  else if (p4Status === "EXEMPT") technicalCert = 22;
  else if (p4Status === "CONDITIONAL") technicalCert = 16;
  else technicalCert = 4;

  let oemBoq = 0;
  if (p8Status === "PASS" && p9Status === "PASS") oemBoq = 20;
  else if (p8Status === "PASS" || p8Status === "CONDITIONAL") oemBoq = 14;
  else oemBoq = 3;

  let emdCompliance = 0;
  if (p6Status === "PASS" || p6Status === "EXEMPT") emdCompliance += 10;
  else emdCompliance += 6;
  if (p7Status === "PASS") emdCompliance += 5;
  else if (p7Status === "CONDITIONAL") emdCompliance += 3;

  let timelineRiskAdjustment = 5;
  if (daysLeft !== null && daysLeft <= 5 && daysLeft >= 0) {
    timelineRiskAdjustment -= 6;
  }
  if (daysLeft !== null && daysLeft < 0) {
    timelineRiskAdjustment -= 20;
  }
  if (p5Status === "CONDITIONAL") timelineRiskAdjustment -= 12;
  if (p11Status === "CONDITIONAL") timelineRiskAdjustment -= 3;
  if (classification === "S7") timelineRiskAdjustment -= 15;

  const rawScore =
    commercialPq +
    technicalCert +
    oemBoq +
    emdCompliance +
    timelineRiskAdjustment;
  const readinessScore = Math.max(8, Math.min(98, rawScore));

  const scoreBreakdown: ScoreBreakdown = {
    commercialPq,
    technicalCert,
    oemBoq,
    emdCompliance,
    timelineRiskAdjustment,
  };

  // Exemption tags for subtle feed pills
  const exemptionTags: string[] = [];
  if (p3Status === "EXEMPT") exemptionTags.push("Zero Experience OK");
  if (p2Status === "EXEMPT") exemptionTags.push("Turnover Waiver");
  if (p6Status === "EXEMPT") exemptionTags.push("EMD Waiver");
  if (classification === "S5") exemptionTags.push("OEM MAF Path");
  if (classification === "S6") exemptionTags.push("Pre-Bid Needed");
  if (req.oemOnlyTender && !profile.isOemManufacturer)
    exemptionTags.push("OEM-Only Gate");
  if (req.mseOnlyExemption && !isActiveMse)
    exemptionTags.push("Udyam MSE Only");

  // Evidence clauses mapped with evaluation outcome
  const paramMap = new Map(parameters.map((p) => [p.id, p]));
  const evidenceClauses = tender.clauses.map((clause) => {
    const p = paramMap.get(clause.parameterId);
    return {
      ...clause,
      status: p?.status ?? "PASS",
      parameterName: p?.name ?? clause.parameterId,
    };
  });

  // Compliance Gaps & Recommended Actions
  const complianceGaps: string[] = [];
  const recommendedActions: string[] = [];

  for (const param of parameters) {
    if (param.status === "FAIL") {
      complianceGaps.push(`${param.name}: ${param.summary}`);
    } else if (param.status === "CONDITIONAL") {
      complianceGaps.push(`${param.name}: ${param.summary}`);
    }
  }

  if (classification === "S6") {
    recommendedActions.push(
      `Raise formal pre-bid clarification referencing ${p5Clause?.clauseRef ?? "ATC PQ Clause"} (Page ${p5Clause?.pageNumber ?? "N/A"}) before proceeding.`
    );
  }
  if (p6Status === "EXEMPT") {
    recommendedActions.push(
      "Attach signed Startup/MSE Bid Securing Declaration & DPIIT (Startup India) / Udyam certificate instead of paying EMD (Earnest Money Deposit)."
    );
  }
  if (req.acceptedOems.length > 0 && matchingOems.length > 0) {
    recommendedActions.push(
      `Request a tender-specific MAF (Manufacturer Authorization Form) referencing ${tender.tenderNumber} from ${matchingOems[0]}.`
    );
  }
  if (p2Status === "EXEMPT" || p3Status === "EXEMPT") {
    recommendedActions.push(
      "Include CA-certified turnover note & DPIIT Recognition Certificate citing DoE OM F.20/2/2014-PPD(Pt.) dated 20.09.2016."
    );
  }
  if (p11Status === "CONDITIONAL" && req.requiredStateOffice) {
    recommendedActions.push(
      `Submit a signed undertaking to open a local support office in ${req.requiredStateOffice} within 30 days of receiving the LoA (Letter of Award).`
    );
  }
  if (classification === "S7") {
    recommendedActions.push(
      "Do Not Bid directly — save bid preparation cost or evaluate consortium/subcontracting with a qualifying prime bidder."
    );
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push(
      "Proceed to Bid Doc Prep: generate Compliance Matrix and Technical Bid Cover Letter."
    );
  }

  const eligibleToBid = ["S1", "S2", "S3", "S4", "S5"].includes(classification);

  return {
    tenderId: tender.id,
    classification,
    classificationLabel: CLASSIFICATION_META[classification].label,
    readinessScore,
    scoreBreakdown,
    eligibleToBid,
    headlineVerdict: buildHeadlineVerdict(classification, tender, profile),
    exemptionTags,
    parameters,
    evidenceClauses,
    complianceGaps,
    recommendedActions,
  };
}

function buildHeadlineVerdict(
  code: ClassificationCode,
  tender: Tender,
  profile: CompanyProfile
): string {
  switch (code) {
    case "S1":
      return `${profile.companyName} meets all commercial, experience, and technical criteria directly without relying on Startup/MSE exemptions.`;
    case "S2":
      return `Eligible via Prior Experience Exemption: ${profile.companyName} satisfies financial norms and qualifies through Startup/MSE work-order relaxation.`;
    case "S3":
      return `Eligible via Turnover Exemption: Prior annual turnover rules are waived under DPIIT (Startup India) / MSE (Micro & Small Enterprise) norms for this tender.`;
    case "S4":
      return `Zero-Experience & Zero-Turnover Pathway Unlocked: Combined Startup/MSE relaxations waive both past revenue and work orders while quality specs align.`;
    case "S5":
      return `Eligible with OEM Backing: Your active OEM (Original Equipment Manufacturer) partnership bridges standalone credential gaps via a signed MAF (Manufacturer Authorization Form).`;
    case "S6":
      return `Caution — Conflicting or Unclear Clauses Found: Submit a pre-bid question on ${tender.tenderNumber} before paying EMD (Earnest Money Deposit) or preparing full bid docs.`;
    case "S7":
      return `Not Eligible under current profile due to a mandatory RFP (Request for Proposal) rule (such as an OEM-only gate, MSME-only restriction, or non-waivable security/turnover requirement).`;
  }
}
