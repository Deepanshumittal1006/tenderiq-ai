import assert from "node:assert/strict";
import { parseIndianPortalDate } from "../src/lib/connectors/date-parser";
import { parseGemPlaywrightHtml } from "../src/lib/connectors/hybrid-sync";
import { getDaysRemaining } from "../src/lib/formatters";
import { DEFAULT_STARTUP_PROFILE } from "../src/data/presets";
import { MOCK_TENDERS } from "../src/data/mock-tenders";
import { evaluateTenderEligibility } from "../src/lib/eligibility-engine";
import { CompanyProfile, Tender, TenderRequirements } from "../src/types/tender";

function makeTender(
  id: string,
  reqOverrides: Partial<TenderRequirements>
): Tender {
  const base = MOCK_TENDERS[0];
  return {
    ...base,
    id,
    tenderNumber: `TEST/${id.toUpperCase()}`,
    deadlineDate: "2026-12-25",
    requirements: {
      ...base.requirements,
      minAvgTurnoverLakhs: 0,
      minSimilarWorkCount: 0,
      minSingleWorkValueLakhs: 0,
      emdAmountLakhs: 2.0,
      turnoverWaiverAllowed: false,
      experienceWaiverAllowed: false,
      emdWaiverAllowed: false,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: [],
      mandatoryCerts: ["ISO 9001"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: false,
      minNetWorthLakhs: 0,
      requiredStateOffice: undefined,
      preBidOpen: true,
      ...reqOverrides,
    },
  };
}

function makeProfile(overrides: Partial<CompanyProfile>): CompanyProfile {
  return {
    ...DEFAULT_STARTUP_PROFILE,
    ...overrides,
  };
}

let passed = 0;
function runCase(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// Case 1: 5-yr experience requirement with Startup exemption -> S2
runCase("1. 5-yr experience with Startup exemption -> S2", () => {
  const tender = makeTender("case-01", {
    minAvgTurnoverLakhs: 50,
    minSimilarWorkCount: 3, // e.g., 5 yrs / 3 projects
    minSingleWorkValueLakhs: 40,
    experienceWaiverAllowed: true,
    emdWaiverAllowed: true,
  });
  const profile = makeProfile({
    turnoverFy2324Lakhs: 60,
    turnoverFy2425Lakhs: 80,
    turnoverFy2526Lakhs: 100, // 80L avg >= 50L
    workOrders: [],
  });
  const res = evaluateTenderEligibility(tender, profile);
  assert.equal(res.classification, "S2");
  assert.equal(res.eligibleToBid, true);
  assert.equal(res.parameters.find((p) => p.id === "P3")?.status, "EXEMPT");
});

// Case 2: ₹5 Cr turnover requirement with exemption -> S3
runCase("2. ₹5 Cr turnover with Startup exemption -> S3", () => {
  const tender = makeTender("case-02", {
    minAvgTurnoverLakhs: 500, // ₹5 Cr
    turnoverWaiverAllowed: true,
    minSimilarWorkCount: 0,
    emdWaiverAllowed: true,
  });
  const profile = makeProfile({
    turnoverFy2324Lakhs: 0,
    turnoverFy2425Lakhs: 0,
    turnoverFy2526Lakhs: 0,
  });
  const res = evaluateTenderEligibility(tender, profile);
  assert.equal(res.classification, "S3");
  assert.equal(res.eligibleToBid, true);
  assert.equal(res.parameters.find((p) => p.id === "P2")?.status, "EXEMPT");
});

// Case 3: Both separate exemptions (Turnover + Experience waived) -> S4
runCase("3. Combined Turnover + Experience exemptions -> S4", () => {
  const tender = makeTender("case-03", {
    minAvgTurnoverLakhs: 200,
    minSimilarWorkCount: 2,
    minSingleWorkValueLakhs: 75,
    turnoverWaiverAllowed: true,
    experienceWaiverAllowed: true,
    emdWaiverAllowed: true,
  });
  const res = evaluateTenderEligibility(tender, DEFAULT_STARTUP_PROFILE);
  assert.equal(res.classification, "S4");
  assert.equal(res.eligibleToBid, true);
  assert.equal(res.parameters.find((p) => p.id === "P2")?.status, "EXEMPT");
  assert.equal(res.parameters.find((p) => p.id === "P3")?.status, "EXEMPT");
});

// Case 4: EMD-only exemption (Turnover & Experience NOT waived) -> S7
runCase("4. EMD-only exemption without PQ waivers -> S7", () => {
  const tender = makeTender("case-04", {
    minAvgTurnoverLakhs: 150,
    minSimilarWorkCount: 1,
    minSingleWorkValueLakhs: 50,
    emdAmountLakhs: 3.0,
    emdWaiverAllowed: true,
    turnoverWaiverAllowed: false,
    experienceWaiverAllowed: false,
  });
  const res = evaluateTenderEligibility(tender, DEFAULT_STARTUP_PROFILE);
  assert.equal(res.parameters.find((p) => p.id === "P6")?.status, "EXEMPT");
  assert.equal(res.parameters.find((p) => p.id === "P2")?.status, "FAIL");
  assert.equal(res.classification, "S7");
  assert.equal(res.eligibleToBid, false);
});

// Case 5: Mandatory non-exemptible technical experience / CERT-In -> S7
runCase("5. Mandatory non-exemptible CERT-In / technical mandate -> S7", () => {
  const tender = makeTender("case-05", {
    minAvgTurnoverLakhs: 100,
    minSimilarWorkCount: 1,
    turnoverWaiverAllowed: true,
    experienceWaiverAllowed: true,
    mandatoryCerts: ["ISO 27001", "CERT-In Empanelled"],
    requiresCertInEmpanelment: true,
    certWaivableForStartup: false,
  });
  const res = evaluateTenderEligibility(tender, DEFAULT_STARTUP_PROFILE);
  assert.equal(res.parameters.find((p) => p.id === "P4")?.status, "FAIL");
  assert.equal(res.classification, "S7");
  assert.equal(res.eligibleToBid, false);
});

// Case 6: OEM experience allowed via MAF, bidder experience not required -> S5
runCase("6. OEM experience & credentials via MAF -> S5", () => {
  const tender = makeTender("case-06", {
    minAvgTurnoverLakhs: 400,
    minSimilarWorkCount: 2,
    minSingleWorkValueLakhs: 150,
    turnoverWaiverAllowed: false,
    experienceWaiverAllowed: false,
    oemMafSupported: true,
    acceptedOems: ["Fortinet", "Cisco"],
    mandatoryCerts: ["ISO 27001"],
  });
  const res = evaluateTenderEligibility(tender, DEFAULT_STARTUP_PROFILE);
  assert.equal(res.classification, "S5");
  assert.equal(res.eligibleToBid, true);
  assert.equal(res.parameters.find((p) => p.id === "P8")?.status, "PASS");
});

// Case 7: Conflicting PQ vs. exemption clauses -> S6
runCase("7. Conflicting PQ vs. exemption clauses -> S6", () => {
  const tender = makeTender("case-07", {
    minAvgTurnoverLakhs: 500,
    minSimilarWorkCount: 3,
    minSingleWorkValueLakhs: 150,
    portalHeaderStartupExempt: true,
    turnoverWaiverAllowed: true,
    experienceWaiverAllowed: true,
    conflictingClauseDetected: true,
    conflictExplanation: "GeM page 1 allows waiver, ATC clause 9.4 forbids it.",
  });
  const res = evaluateTenderEligibility(tender, DEFAULT_STARTUP_PROFILE);
  assert.equal(res.classification, "S6");
  assert.equal(res.parameters.find((p) => p.id === "P5")?.status, "CONDITIONAL");
  assert.equal(res.eligibleToBid, false);
});

// Case 8: DPIIT insufficient for stated exemption (e.g., >10 yrs age cap expired or no DPIIT) -> S7
runCase("8. DPIIT insufficient / >10-yr age cap expired -> S7", () => {
  const tender = makeTender("case-08", {
    minAvgTurnoverLakhs: 120,
    minSimilarWorkCount: 1,
    turnoverWaiverAllowed: true,
    experienceWaiverAllowed: true,
  });
  const expiredStartup = makeProfile({
    incorporationDate: "2012-01-10", // >14 years old: DPIIT cap is 10 yrs under G.S.R. 127(E)
    dpiitRegistered: true,
    udyamRegistered: false,
    msmeCategory: "None",
  });
  const res = evaluateTenderEligibility(tender, expiredStartup);
  assert.equal(res.parameters.find((p) => p.id === "P2")?.status, "FAIL");
  assert.equal(res.classification, "S7");
  assert.equal(res.eligibleToBid, false);
});

// Case 9: MSME valid but Startup invalid (Udyam MSE passes; DPIIT-only Startup fails)
runCase("9. MSME-only tender: Udyam Micro valid (S4), DPIIT-only invalid (S7)", () => {
  const tender = MOCK_TENDERS.find((t) => t.id === "tnd-08");
  assert.ok(tender, "tnd-08 must exist");

  // 9a: DPIIT Startup without Udyam -> S7
  const dpiitOnly = makeProfile({
    dpiitRegistered: true,
    udyamRegistered: false,
    msmeCategory: "None",
    udyamNicMatch: false,
  });
  const resStartup = evaluateTenderEligibility(tender, dpiitOnly);
  assert.equal(resStartup.parameters.find((p) => p.id === "P7")?.status, "FAIL");
  assert.equal(resStartup.classification, "S7");
  assert.equal(resStartup.eligibleToBid, false);

  // 9b: Zero-turnover Udyam Micro MSE with matching NIC -> S4
  const udyamMicro = makeProfile({
    dpiitRegistered: false,
    udyamRegistered: true,
    msmeCategory: "Micro",
    udyamNicMatch: true,
  });
  const resMse = evaluateTenderEligibility(tender, udyamMicro);
  assert.equal(resMse.parameters.find((p) => p.id === "P7")?.status, "PASS");
  assert.equal(resMse.classification, "S4");
  assert.equal(resMse.eligibleToBid, true);
});

// Case 10: No relaxation available -> S7
runCase("10. No relaxation available for zero-exp bidder -> S7", () => {
  const tender = makeTender("case-10", {
    minAvgTurnoverLakhs: 300,
    minSimilarWorkCount: 2,
    minSingleWorkValueLakhs: 100,
    turnoverWaiverAllowed: false,
    experienceWaiverAllowed: false,
    emdWaiverAllowed: false,
    oemMafSupported: false,
  });
  const res = evaluateTenderEligibility(tender, DEFAULT_STARTUP_PROFILE);
  assert.equal(res.classification, "S7");
  assert.equal(res.eligibleToBid, false);
});

console.log(`\nALL ${passed}/10 ACCEPTANCE CASES PASSED.`);

// Live IST calendar-day difference check (no DST/timezone ±1 day drift)
assert.equal(
  getDaysRemaining("2027-01-01", "2026-12-23"),
  9,
  "getDaysRemaining('2027-01-01', '2026-12-23') must equal 9 days"
);
console.log("PASS: Live IST date math check (2027-01-01 minus 2026-12-23 === 9 days)");

// GeM DD-MM-YYYY date parsing regression checks (never swap MM-DD-YYYY)
assert.equal(
  parseIndianPortalDate("08-12-2026 11:52 AM"),
  "2026-12-08",
  "GeM Start Date 08-12-2026 11:52 AM must parse as 2026-12-08 (08 Dec 2026)"
);
assert.equal(
  parseIndianPortalDate("29-12-2026 3:00 PM"),
  "2026-12-29",
  "GeM End Date 29-12-2026 3:00 PM must parse as 2026-12-29 (29 Dec 2026)"
);
const gemParsed = parseGemPlaywrightHtml(
  `<div class="card">
    <div class="block_header"><a>Supply of Next Generation Firewall Appliance</a></div>
    <span>GEM/2026/B/9999999</span>
    <span>End Date: 29-12-2026 3:00 PM</span>
    <span>Start Date: 08-12-2026 11:52 AM</span>
  </div>`
);
assert.equal(gemParsed.length, 1);
assert.equal(gemParsed[0].publishedDate, "2026-12-08");
assert.equal(gemParsed[0].submissionDeadline, "2026-12-29");
console.log("PASS: GeM DD-MM-YYYY Start/End Date parsing checks (no MM-DD swap)");
