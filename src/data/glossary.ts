export type GlossaryCategory =
  | "Deposits & Money"
  | "Bid Documents"
  | "Eligibility & Policy"
  | "Execution & Penalties"
  | "Portals & Compliance";

export interface GlossaryEntry {
  id: string;
  shortForm: string;
  aliases?: string[];
  fullForm: string;
  simpleExplanation: string;
  category: GlossaryCategory;
}

export const TENDER_GLOSSARY: GlossaryEntry[] = [
  {
    id: "EMD",
    shortForm: "EMD",
    fullForm: "Earnest Money Deposit",
    simpleExplanation:
      "A refundable security deposit submitted with your bid to show serious intent. Often waived for DPIIT Startups and Udyam Micro/Small Enterprises.",
    category: "Deposits & Money",
  },
  {
    id: "PBG",
    shortForm: "PBG / ePBG",
    aliases: ["ePBG", "Performance BG"],
    fullForm: "Performance Bank Guarantee (or Electronic PBG)",
    simpleExplanation:
      "A bank guarantee (usually 3%–5% of the contract value) submitted only if you win the tender, protecting the buyer if work is delayed or incomplete.",
    category: "Deposits & Money",
  },
  {
    id: "BOQ",
    shortForm: "BOQ",
    fullForm: "Bill of Quantities",
    simpleExplanation:
      "The itemized shopping list of hardware, software, or services required in the tender, showing exact quantities, units, and basic specifications.",
    category: "Bid Documents",
  },
  {
    id: "RFP",
    shortForm: "RFP",
    fullForm: "Request for Proposal",
    simpleExplanation:
      "The main tender rulebook explaining what the government department wants to buy, who is eligible to apply, and how bids will be scored.",
    category: "Bid Documents",
  },
  {
    id: "NIT",
    shortForm: "NIT",
    fullForm: "Notice Inviting Tender",
    simpleExplanation:
      "The official public announcement summarizing a new tender, key dates, estimated value, and where to download the detailed documents.",
    category: "Bid Documents",
  },
  {
    id: "EOI",
    shortForm: "EOI",
    fullForm: "Expression of Interest",
    simpleExplanation:
      "An early invitation asking interested companies to submit their capabilities so the buyer can shortlist qualified vendors before a full price bid.",
    category: "Bid Documents",
  },
  {
    id: "ATC",
    shortForm: "ATC",
    fullForm: "Additional Terms & Conditions",
    simpleExplanation:
      "Custom rules added by the buying department on top of standard portal rules. Always read this carefully—it can override portal-level Startup waivers.",
    category: "Bid Documents",
  },
  {
    id: "PQ",
    shortForm: "PQ",
    fullForm: "Pre-Qualification Criteria",
    simpleExplanation:
      "The minimum eligibility checklist (such as annual turnover, past project count, and certificates) your company must pass before your price is opened.",
    category: "Eligibility & Policy",
  },
  {
    id: "MAF",
    shortForm: "MAF",
    fullForm: "Manufacturer Authorization Form",
    simpleExplanation:
      "An official letter from a product manufacturer authorizing you to bid and supply their hardware/software with full factory warranty support.",
    category: "Eligibility & Policy",
  },
  {
    id: "OEM",
    shortForm: "OEM",
    fullForm: "Original Equipment Manufacturer",
    simpleExplanation:
      "The company that originally makes the product or software (for example, Fortinet, Dell, or Hikvision), as opposed to a reseller or integrator.",
    category: "Eligibility & Policy",
  },
  {
    id: "SI",
    shortForm: "SI",
    fullForm: "System Integrator",
    simpleExplanation:
      "An IT or engineering company that combines hardware, software, cabling, and support from multiple manufacturers into one working solution for the client.",
    category: "Eligibility & Policy",
  },
  {
    id: "DPIIT",
    shortForm: "DPIIT",
    fullForm: "Department for Promotion of Industry and Internal Trade",
    simpleExplanation:
      "The central government body that issues official 'Startup India' recognition certificates. Recognition unlocks turnover and experience waivers in many tenders.",
    category: "Eligibility & Policy",
  },
  {
    id: "MSE",
    shortForm: "MSE / MSME",
    aliases: ["MSME"],
    fullForm: "Micro, Small & Medium Enterprises",
    simpleExplanation:
      "Official business size classification in India. Note that government procurement waivers for deposits and experience generally apply only to Micro and Small firms, not Medium.",
    category: "Eligibility & Policy",
  },
  {
    id: "Udyam",
    shortForm: "Udyam",
    fullForm: "Udyam Registration (MSME Certificate)",
    simpleExplanation:
      "India's free online registration number for Micro, Small, and Medium businesses. Required to claim MSE deposit waivers and purchase preferences.",
    category: "Eligibility & Policy",
  },
  {
    id: "MII",
    shortForm: "MII",
    fullForm: "Make in India (Public Procurement Preference)",
    simpleExplanation:
      "Rules favoring goods made in India: Class-I suppliers have 50%+ local Indian content, while Class-II suppliers have 20%–50% local content.",
    category: "Eligibility & Policy",
  },
  {
    id: "QCBS",
    shortForm: "QCBS",
    fullForm: "Quality and Cost Based Selection",
    simpleExplanation:
      "A scoring method (such as 70% technical quality, 30% price) where the best-scoring proposal wins rather than just the cheapest bid.",
    category: "Bid Documents",
  },
  {
    id: "L1",
    shortForm: "L1",
    fullForm: "Lowest Evaluated Bidder",
    simpleExplanation:
      "The technically qualified company quoting the lowest total price. Under L1 tenders, the lowest compliant quote wins the contract.",
    category: "Bid Documents",
  },
  {
    id: "RA",
    shortForm: "RA",
    fullForm: "Reverse Auction",
    simpleExplanation:
      "A live online price-bidding round after technical qualification where shortlisted bidders lower their quotes in real time to compete for L1.",
    category: "Bid Documents",
  },
  {
    id: "SLA",
    shortForm: "SLA",
    fullForm: "Service Level Agreement",
    simpleExplanation:
      "Guaranteed performance promises after installation—such as 99.5% system uptime or fixing faulty hardware within 4 hours—with penalties if missed.",
    category: "Execution & Penalties",
  },
  {
    id: "LD",
    shortForm: "LD",
    fullForm: "Liquidated Damages",
    simpleExplanation:
      "An automatic late-delivery fee (commonly 0.5% per week of delay, capped at 10%) deducted from your invoice if you miss project deadlines.",
    category: "Execution & Penalties",
  },
  {
    id: "DLP",
    shortForm: "DLP",
    fullForm: "Defect Liability Period",
    simpleExplanation:
      "A post-handover warranty window (often 12 months) during which you must fix any faults or installation defects at your own cost.",
    category: "Execution & Penalties",
  },
  {
    id: "CRAC",
    shortForm: "CRAC",
    fullForm: "Consignee Receipt & Acceptance Certificate",
    simpleExplanation:
      "The buyer's official sign-off confirming your items arrived and passed inspection on GeM. Payment timelines usually start after CRAC is issued.",
    category: "Execution & Penalties",
  },
  {
    id: "SITC",
    shortForm: "SITC",
    fullForm: "Supply, Installation, Testing & Commissioning",
    simpleExplanation:
      "End-to-end delivery responsibility: you do not just drop off boxes—you install everything on site, test it, and hand over a working system.",
    category: "Execution & Penalties",
  },
  {
    id: "O&M",
    shortForm: "O&M",
    aliases: ["AMC"],
    fullForm: "Operations & Maintenance (and AMC)",
    simpleExplanation:
      "Ongoing post-installation upkeep—monitoring systems, fixing faults, replacing parts, or stationing engineers under a multi-year maintenance contract.",
    category: "Execution & Penalties",
  },
  {
    id: "GeM",
    shortForm: "GeM",
    fullForm: "Government e-Marketplace",
    simpleExplanation:
      "India's central online portal where ministries, states, and PSUs buy goods and services, publish bids, and issue orders directly.",
    category: "Portals & Compliance",
  },
  {
    id: "CPPP",
    shortForm: "CPPP",
    fullForm: "Central Public Procurement Portal",
    simpleExplanation:
      "The Government of India's national e-tendering portal (eprocure.gov.in) used by central ministries, defence units, and public agencies.",
    category: "Portals & Compliance",
  },
  {
    id: "GePNIC",
    shortForm: "GePNIC",
    fullForm: "Government e-Procurement System of NIC",
    simpleExplanation:
      "The shared e-tendering software platform run by NIC that powers most State Government eProcure websites (like Maharashtra and Karnataka).",
    category: "Portals & Compliance",
  },
  {
    id: "GTC",
    shortForm: "GTC",
    fullForm: "General Terms & Conditions",
    simpleExplanation:
      "The standard baseline rules published by GeM or a department that apply automatically to every tender unless overridden by Buyer ATC.",
    category: "Bid Documents",
  },
  {
    id: "CERT-In",
    shortForm: "CERT-In",
    fullForm: "Indian Computer Emergency Response Team",
    simpleExplanation:
      "India's national cybersecurity agency. Critical IT security audit tenders often require your company to be officially empanelled by CERT-In.",
    category: "Portals & Compliance",
  },
  {
    id: "STQC",
    shortForm: "STQC",
    fullForm: "Standardisation Testing and Quality Certification",
    simpleExplanation:
      "A MeitY government testing lab wing. CCTV cameras and Aadhaar biometric scanners in Indian tenders often need valid STQC safety/security test reports.",
    category: "Portals & Compliance",
  },
  {
    id: "JV",
    shortForm: "JV",
    fullForm: "Joint Venture / Consortium",
    simpleExplanation:
      "A formal partnership where two or more companies team up to bid together so they can combine their turnover, certifications, or past project experience.",
    category: "Eligibility & Policy",
  },
  {
    id: "DSC",
    shortForm: "DSC",
    fullForm: "Digital Signature Certificate",
    simpleExplanation:
      "A Class-3 encrypted USB token issued in an authorized director's name, legally required to sign and upload bids on e-tendering portals.",
    category: "Portals & Compliance",
  },
  {
    id: "TEC/MTCTE",
    shortForm: "TEC / MTCTE",
    aliases: ["TEC", "MTCTE"],
    fullForm: "Telecom Engineering Centre / Mandatory Testing & Certification of Telecom Equipment",
    simpleExplanation:
      "Government telecom safety and interoperability certification required in India before routers, switches, or telecom gear can be sold to public networks.",
    category: "Portals & Compliance",
  },
  {
    id: "GFR",
    shortForm: "GFR 2017",
    aliases: ["GFR"],
    fullForm: "General Financial Rules, 2017",
    simpleExplanation:
      "The Ministry of Finance's master rulebook for how Indian government offices spend money, including Rule 170 (EMD exemption) and Rule 173 (Startup relaxation).",
    category: "Portals & Compliance",
  },
  {
    id: "LoA",
    shortForm: "LoA",
    fullForm: "Letter of Award",
    simpleExplanation:
      "The official confirmation letter from the buyer informing the winning bidder that their quote has been accepted and contract work can start.",
    category: "Bid Documents",
  },
];

const LOOKUP = new Map<string, GlossaryEntry>();
for (const entry of TENDER_GLOSSARY) {
  LOOKUP.set(entry.id.toLowerCase(), entry);
  LOOKUP.set(entry.shortForm.toLowerCase(), entry);
  if (entry.aliases) {
    for (const alias of entry.aliases) {
      LOOKUP.set(alias.toLowerCase(), entry);
    }
  }
}

export function lookupGlossaryTerm(term: string): GlossaryEntry | undefined {
  return LOOKUP.get(term.trim().toLowerCase());
}
