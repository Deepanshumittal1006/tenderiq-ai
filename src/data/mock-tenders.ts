import {
  BidSynopsisPdfFields,
  OfficialDocument,
  PortalName,
  Tender,
} from "@/types/tender";

const PORTAL_SOURCE_URLS: Record<PortalName, string> = {
  GeM: "https://bidplus.gem.gov.in/all-bids",
  CPPP: "https://eprocure.gov.in/eprocure/app",
  "State eProcure": "https://eprocure.gov.in/cppp/stateprocure",
  NICSI: "https://nicsi.nic.in/tenders",
  STPI: "https://www.stpi.in/en/tenders",
  BECIL: "https://www.becil.com/tenders",
  NeGD: "https://negd.gov.in/tender-notice/",
  MeitY: "https://www.meity.gov.in/tenders",
  NIELIT: "https://www.nielit.gov.in/tenders",
  DIC: "https://dic.gov.in/tenders/",
  "C-DAC": "https://www.cdac.in/index.aspx?id=tenders",
};

function buildStandardOfficialDocs(
  tender: Omit<Tender, "officialDocuments" | "synopsisFields">
): OfficialDocument[] {
  const slug = tender.tenderNumber.replace(/[^a-zA-Z0-9]/g, "_");
  const portalUrl =
    tender.portal === "State eProcure" && tender.state === "Maharashtra"
      ? "https://mahatenders.gov.in"
      : tender.portal === "State eProcure" && tender.state === "Karnataka"
        ? "https://eproc.karnataka.gov.in"
        : PORTAL_SOURCE_URLS[tender.portal];

  const docs: OfficialDocument[] = [
    {
      id: `${tender.id}-doc-nit`,
      title: "Notice Inviting Tender (NIT)",
      type: "NIT",
      fileName: `${slug}_NIT_Notice.pdf`,
      fileSize: "412 KB",
      publishedDate: tender.publishedDate,
      sourcePortalUrl: portalUrl,
    },
    {
      id: `${tender.id}-doc-rfp`,
      title: "Main RFP & Technical Eligibility Document",
      type: "RFP",
      fileName: `${slug}_Main_RFP_Document.pdf`,
      fileSize: "2.4 MB",
      publishedDate: tender.publishedDate,
      sourcePortalUrl: portalUrl,
    },
    {
      id: `${tender.id}-doc-boq`,
      title: "Bill of Quantities (BOQ) Schedule",
      type: "BOQ",
      fileName: `${slug}_BOQ_Schedule.csv`,
      fileSize: "84 KB",
      publishedDate: tender.publishedDate,
      sourcePortalUrl: portalUrl,
    },
    {
      id: `${tender.id}-doc-atc`,
      title: "Buyer Additional Terms & Conditions (ATC)",
      type: "ATC",
      fileName: `${slug}_ATC_Terms.pdf`,
      fileSize: "690 KB",
      publishedDate: tender.publishedDate,
      sourcePortalUrl: portalUrl,
    },
  ];

  tender.updates.forEach((u, idx) => {
    docs.push({
      id: `${tender.id}-doc-upd-${idx + 1}`,
      title: `${u.corrigendumNo} — ${u.type}`,
      type: u.type === "Exemption Confirmed" ? "Pre-Bid Minutes" : "Corrigendum",
      fileName: `${slug}_Corrigendum_${idx + 1}.pdf`,
      fileSize: "318 KB",
      publishedDate: u.date,
      sourcePortalUrl: portalUrl,
    });
  });

  return docs;
}

const RAW_MOCK_TENDERS: Omit<Tender, "officialDocuments" | "synopsisFields">[] = [
  {
    id: "tnd-01",
    tenderNumber: "GEM/2026/B/5418902",
    portal: "GeM",
    domain: "IT Infra & SI",
    title: "District Collectorate IT Helpdesk, Endpoint Asset Tracking & LAN Maintenance",
    briefSynopsis:
      "3-year on-site IT support team, 450 computer asset software licenses, and office network cabling for Mysuru Collectorate; no prior experience needed and full EMD (Earnest Money Deposit) waiver for Startups.",
    scopeOfWorkBrief:
      "Provide 8 full-time on-site IT support engineers across Mysuru Collectorate and 14 local taluk offices for 3 years using a helpdesk ticketing tool. Supply and set up 450 computer software licenses to track assets and push security updates. Install, test, and certify 120 office LAN (Local Area Network) cable points.",
    department: "District e-Governance Society, Mysuru (Govt. of Karnataka)",
    location: "Mysuru, Karnataka",
    state: "Karnataka",
    estimatedValueLakhs: 68,
    publishedDate: "2026-12-03",
    preBidDate: "2026-12-10",
    deadlineDate: "2026-12-19",
    aiSummary:
      "A beginner-friendly 3-year IT support and office networking contract across 14 taluk offices. There is no minimum turnover or past-project hurdle, and DPIIT (Startup India) firms only need a basic ISO 9001 quality certificate.",
    requirements: {
      minAvgTurnoverLakhs: 0,
      minSimilarWorkCount: 0,
      minSingleWorkValueLakhs: 0,
      emdAmountLakhs: 1.5,
      pbgPercent: 3,
      bidValidityDays: 90,
      portalHeaderStartupExempt: true,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: true,
      experienceWaiverAllowed: true,
      emdWaiverAllowed: true,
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
      requiredStateOffice: "Karnataka",
      officePostAwardAllowed: true,
      preBidOpen: false,
    },
    boq: [
      {
        id: "BOQ-1.1",
        itemName: "On-Site L1/L2 IT Support Engineers",
        category: "Services",
        qty: 8,
        unit: "Man-Months x 36",
        specSummary: "Graduate IT support engineers with ITSM ticketing proficiency",
      },
      {
        id: "BOQ-1.2",
        itemName: "Endpoint Asset & Patch Management Agents",
        category: "Software",
        qty: 450,
        unit: "Licenses",
        specSummary: "Agent-based OS patch, software metering, and asset discovery",
      },
      {
        id: "BOQ-1.3",
        itemName: "Cat6 UTP Patch Panels, I/O Boxes & Testing",
        category: "Hardware",
        qty: 120,
        unit: "Nodes",
        specSummary: "TIA/EIA-568-C.2 compliant passive cabling and Fluke certification",
      },
    ],
    clauses: [
      {
        id: "CL-1A",
        parameterId: "P2",
        clauseRef: "GeM Bid Sec II, Cl. 2.1",
        pageNumber: 4,
        policyRef: "GFR 2017 Rule 173(i)",
        excerpt: "Minimum Average Annual Turnover: Not mandated for this service bid; standard positive net worth required.",
      },
      {
        id: "CL-1B",
        parameterId: "P6",
        clauseRef: "GeM ATC Cl. 6.2",
        pageNumber: 9,
        policyRef: "GFR 2017 Rule 170(i)",
        excerpt: "EMD of ₹1,50,000 is exempted for DPIIT recognized Startups and Udyam MSEs submitting Bid Securing Declaration.",
      },
    ],
    updates: [
      {
        id: "UPD-1.1",
        date: "2026-12-11",
        corrigendumNo: "Corrigendum-01",
        type: "PQ Clarification",
        summary: "Confirmed ISO 9001:2015 certificate suffices for technical quality baseline.",
        impactOnStartup: "Positive",
      },
    ],
    complianceChecklist: [
      { clauseRef: "Sec II Cl. 1", requirement: "Certificate of Incorporation & PAN/GST", documentRequired: "MCA CoI, GST Reg, PAN" },
      { clauseRef: "Sec II Cl. 3", requirement: "ISO 9001:2015 Quality Certification", documentRequired: "Valid ISO 9001 Certificate" },
      { clauseRef: "ATC Cl. 6.2", requirement: "EMD Exemption Undertaking", documentRequired: "DPIIT Certificate + Bid Securing Declaration" },
    ],
  },
  {
    id: "tnd-02",
    tenderNumber: "CPPP/2026/POL-KA/9921",
    portal: "CPPP",
    domain: "Cybersecurity & SOC",
    title: "State Cyber Forensics Lab Workstation Upgrade & EDR Deployment",
    briefSynopsis:
      "Supply 18 forensic computers and 600 cyber-protection licenses for Karnataka Police; Startups do not need past work orders if backed by an OEM (Original Equipment Manufacturer) letter.",
    scopeOfWorkBrief:
      "Deliver, set up, and test 18 high-power forensic desktop computers equipped with specialized evidence-safe drives. Install 600 EDR (Endpoint Detection & Response) security licenses across police computers with 3 years of offline ransomware protection. Run a 5-day practical training workshop for investigators and provide 3-year on-site warranty support.",
    department: "State Crime Records Bureau (SCRB), Bengaluru",
    location: "Bengaluru, Karnataka",
    state: "Karnataka",
    estimatedValueLakhs: 185,
    publishedDate: "2026-12-01",
    preBidDate: "2026-12-16",
    deadlineDate: "2026-12-23",
    aiSummary:
      "Karnataka Police wants 18 forensic workstations and 600 cyber-defense software licenses. Past project experience is waived for DPIIT (Startup India) and Udyam MSE (Micro & Small Enterprise) bidders, provided you attach an authorization letter from the hardware maker.",
    requirements: {
      minAvgTurnoverLakhs: 0,
      minSimilarWorkCount: 1,
      minSingleWorkValueLakhs: 45,
      emdAmountLakhs: 3.7,
      pbgPercent: 5,
      bidValidityDays: 120,
      portalHeaderStartupExempt: true,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: true,
      experienceWaiverAllowed: true,
      emdWaiverAllowed: true,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: ["Dell", "CrowdStrike", "Sophos"],
      mandatoryCerts: ["ISO 9001"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: false,
      minNetWorthLakhs: 0,
      requiredStateOffice: "Karnataka",
      officePostAwardAllowed: true,
      preBidOpen: true,
    },
    boq: [
      {
        id: "BOQ-2.1",
        itemName: "High-Throughput Forensic Tower Workstations",
        category: "Hardware",
        qty: 18,
        unit: "Nos",
        specSummary: "Dual Xeon / 128GB ECC RAM / Hardware Write-Blockers",
        preferredOem: "Dell",
      },
      {
        id: "BOQ-2.2",
        itemName: "Next-Gen Endpoint Detection & Response (EDR)",
        category: "Software",
        qty: 600,
        unit: "Endpoints (3-Yr)",
        specSummary: "MITRE ATT&CK telemetry, ransomware rollback, offline air-gap support",
      },
      {
        id: "BOQ-2.3",
        itemName: "Deployment & Investigator Training",
        category: "Services",
        qty: 1,
        unit: "Lot",
        specSummary: "5-day hands-on triage workshop & playbook handover",
      },
    ],
    clauses: [
      {
        id: "CL-2A",
        parameterId: "P3",
        clauseRef: "RFP Sec III, Cl. 4.3",
        pageNumber: 12,
        policyRef: "DoE OM F.20/2/2014-PPD(Pt.) dt. 20.09.2016",
        excerpt: "Prior Experience of 1 similar work order (₹45L+) is relaxed to NIL for DPIIT Startups & MSEs subject to meeting technical BOQ compliance.",
      },
      {
        id: "CL-2B",
        parameterId: "P8",
        clauseRef: "RFP Sec IV, Cl. 8.1",
        pageNumber: 17,
        policyRef: "Standard OEM Warranty Rule",
        excerpt: "Bidder must enclose valid Manufacturer Authorization Form (MAF) from Workstation OEM confirming 3-year NBD onsite support.",
      },
    ],
    updates: [
      {
        id: "UPD-2.1",
        date: "2026-12-12",
        corrigendumNo: "Corrigendum-01",
        type: "Date Extension",
        summary: "Pre-bid conference shifted to 16 Dec 2026; submission deadline extended to 23 Dec 2026.",
        impactOnStartup: "Positive",
      },
    ],
    complianceChecklist: [
      { clauseRef: "Sec III Cl. 4.3", requirement: "Work Order or Startup Exemption Claim", documentRequired: "WO Copies OR DPIIT Startup Certificate" },
      { clauseRef: "Sec IV Cl. 8.1", requirement: "OEM MAF for Workstations", documentRequired: "Signed Dell / HP MAF citing CPPP Tender ID" },
      { clauseRef: "Sec II Cl. 5.0", requirement: "EMD / Bid Security Exemption", documentRequired: "Bid Securing Declaration on Letterhead" },
    ],
  },
  {
    id: "tnd-03",
    tenderNumber: "STPI/2026/CLOUD-048",
    portal: "STPI",
    domain: "Cloud & Data Center",
    title: "National AgriTech Data Lake Cloud Migration & Managed Kubernetes Hosting",
    briefSynopsis:
      "Move 14 agriculture websites to government-approved Indian cloud hosting for STPI (Software Technology Parks of India); the ₹1.5 Cr turnover rule is waived for Startups via a live technical demo.",
    scopeOfWorkBrief:
      "Modernize and move 14 older state agriculture websites to the cloud without taking them offline, adding automated security checks. Set up and run MeitY-approved Indian cloud servers (Production and Disaster Recovery) for 3 years. Guarantee 99.95% website uptime with ongoing updates and monthly health reports.",
    department: "Software Technology Parks of India (STPI) — Meghalaya Hub",
    location: "Shillong / Remote Delivery",
    state: "Meghalaya",
    estimatedValueLakhs: 240,
    publishedDate: "2026-12-09",
    preBidDate: "2026-12-18",
    deadlineDate: "2026-12-27",
    aiSummary:
      "Move 14 agriculture portals onto government-approved Indian cloud infrastructure. Although the tender asks for ₹1.5 Cr annual turnover, DPIIT (Startup India) companies get a full waiver and prove their skills through a 45-minute live technical demo instead of past government contracts.",
    requirements: {
      minAvgTurnoverLakhs: 150,
      minSimilarWorkCount: 0,
      minSingleWorkValueLakhs: 0,
      emdAmountLakhs: 4.8,
      pbgPercent: 5,
      bidValidityDays: 120,
      portalHeaderStartupExempt: true,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: true,
      experienceWaiverAllowed: true,
      emdWaiverAllowed: true,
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
      officePostAwardAllowed: true,
      preBidOpen: true,
    },
    boq: [
      {
        id: "BOQ-3.1",
        itemName: "MeitY-Empanelled Managed Kubernetes Cluster (Prod + DR)",
        category: "Services",
        qty: 36,
        unit: "Months",
        specSummary: "64 vCPU, 256GB RAM, Data Residency in India, 99.95% SLA",
      },
      {
        id: "BOQ-3.2",
        itemName: "Application Refactoring & CI/CD Pipeline Setup",
        category: "Services",
        qty: 14,
        unit: "Apps",
        specSummary: "Zero-downtime DB migration, container hardening, WAF rules",
      },
    ],
    clauses: [
      {
        id: "CL-3A",
        parameterId: "P2",
        clauseRef: "STPI RFP Cl. 5.1",
        pageNumber: 11,
        policyRef: "DPIIT G.S.R. 127(E) & DoE OM 20.09.2016",
        excerpt: "Minimum Avg Annual Turnover of ₹1.50 Cr over last 3 FYs is waived for DPIIT recognized Startups upon submission of valid DPIIT recognition.",
      },
      {
        id: "CL-3B",
        parameterId: "P3",
        clauseRef: "STPI RFP Cl. 5.4",
        pageNumber: 12,
        policyRef: "QCBS Technical POC Norm",
        excerpt: "No prior government work order mandated; technical qualification assessed via 45-minute live Kubernetes architecture & migration POC.",
      },
    ],
    updates: [],
    complianceChecklist: [
      { clauseRef: "Cl. 5.1", requirement: "Turnover or DPIIT Waiver", documentRequired: "CA Turnover Cert OR DPIIT Recognition" },
      { clauseRef: "Cl. 5.4", requirement: "Technical Architecture Deck for POC", documentRequired: "Kubernetes Migration Plan PDF" },
    ],
  },
  {
    id: "tnd-04",
    tenderNumber: "GEM/2026/B/5502314",
    portal: "GeM",
    domain: "CCTV & Surveillance",
    title: "Smart City Phase-II IP CCTV, ANPR Cameras & Command Center Integration",
    briefSynopsis:
      "Supply and install 220 smart CCTV cameras with 3-year upkeep for Pune Smart City; Startups get waivers on both turnover and past projects, but cameras must meet MII (Make in India) Class-I local rules.",
    scopeOfWorkBrief:
      "Supply, mount on poles, connect, and activate 140 number-plate-reading cameras and 80 zoom PTZ (Pan-Tilt-Zoom) security cameras certified by STQC (Standardisation Testing and Quality Certification). Connect all live video feeds into the city's central command center software. Maintain the camera network for 3 years under an AMC (Annual Maintenance Contract) with a 98.5% uptime promise.",
    department: "Pimpri-Chinchwad Smart City Limited (Govt. of Maharashtra)",
    location: "Pune, Maharashtra",
    state: "Maharashtra",
    estimatedValueLakhs: 360,
    publishedDate: "2026-11-29",
    preBidDate: "2026-12-08",
    deadlineDate: "2026-12-18",
    aiSummary:
      "SITC (Supply, Installation, Testing & Commissioning) plus 3-year maintenance of 220 smart city street cameras. Both the ₹1.2 Cr turnover rule and the 2-project experience rule are waived for Startups and MSEs (Micro & Small Enterprises), along with full EMD (Earnest Money Deposit) exemption—just ensure your camera maker is Make in India Class-I (50%+ local content).",
    requirements: {
      minAvgTurnoverLakhs: 120,
      minSimilarWorkCount: 2,
      minSingleWorkValueLakhs: 75,
      emdAmountLakhs: 7.2,
      pbgPercent: 3,
      bidValidityDays: 90,
      portalHeaderStartupExempt: true,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: true,
      experienceWaiverAllowed: true,
      emdWaiverAllowed: true,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: ["Hikvision", "CP Plus", "Axis"],
      mandatoryCerts: ["ISO 9001"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: true,
      minNetWorthLakhs: 0,
      requiredStateOffice: "Maharashtra",
      officePostAwardAllowed: true,
      preBidOpen: false,
    },
    boq: [
      {
        id: "BOQ-4.1",
        itemName: "4MP Outdoor ANPR Bullet IP Cameras (STQC Tested)",
        category: "Hardware",
        qty: 140,
        unit: "Nos",
        specSummary: "60fps, IR 60m, IP67, IK10, ONVIF Profile S/G/T, STQC Certified",
        preferredOem: "Hikvision",
      },
      {
        id: "BOQ-4.2",
        itemName: "4MP 36x Optical Zoom PTZ Cameras",
        category: "Hardware",
        qty: 80,
        unit: "Nos",
        specSummary: "Auto-tracking, PoE++, NEMA 4X housing",
        preferredOem: "Hikvision",
      },
      {
        id: "BOQ-4.3",
        itemName: "VMS Integration, Pole Mounting & 3-Yr Comprehensive AMC",
        category: "AMC",
        qty: 1,
        unit: "Project",
        specSummary: "98.5% camera uptime SLA, edge-to-ICCC fiber splicing",
      },
    ],
    clauses: [
      {
        id: "CL-4A",
        parameterId: "P2",
        clauseRef: "GeM Bid Sec I, Cl. 3",
        pageNumber: 2,
        policyRef: "GeM GTC Cl. 4(xiii) & DoE OM 20.09.2016",
        excerpt: "MSE & Startup Relaxation: Turnover criteria (₹1.20 Cr) and Past Experience (2 WOs of ₹75L) are BOTH exempted for valid DPIIT Startups/MSEs.",
      },
      {
        id: "CL-4B",
        parameterId: "P9",
        clauseRef: "ATC Cl. 11.2",
        pageNumber: 15,
        policyRef: "DPIIT PPP-MII Order 2017",
        excerpt: "Only Class-I Local Suppliers (≥50% local content) are eligible for camera hardware under MeitY STQC CCTV guidelines.",
      },
    ],
    updates: [
      {
        id: "UPD-4.1",
        date: "2026-12-10",
        corrigendumNo: "Corrigendum-01",
        type: "Exemption Confirmed",
        summary: "Clarified in pre-bid minutes that DPIIT Startups need not submit past surveillance WOs if OEM MAF & STQC camera compliance are enclosed.",
        impactOnStartup: "Positive",
      },
    ],
    complianceChecklist: [
      { clauseRef: "Sec I Cl. 3", requirement: "Startup / MSE Exemption Documents", documentRequired: "DPIIT Certificate + Exemption Undertaking" },
      { clauseRef: "ATC Cl. 11.2", requirement: "MII Class-I Self-Declaration", documentRequired: "Local Content Declaration (≥50%)" },
      { clauseRef: "BOQ 4.1", requirement: "OEM MAF + STQC Test Report", documentRequired: "Hikvision/CP Plus MAF & STQC Certificate" },
    ],
  },
  {
    id: "tnd-05",
    tenderNumber: "NICSI/2026/SEC/114",
    portal: "NICSI",
    domain: "Network & Firewall",
    title: "State Secretariat Zero-Trust NGFW, SD-WAN & Perimeter Security Refresh",
    briefSynopsis:
      "Upgrade office firewalls and branch network security across 22 Telangana Secretariat blocks; Startups with zero turnover can still qualify by using an OEM (Original Equipment Manufacturer) MAF (Manufacturer Authorization Form).",
    scopeOfWorkBrief:
      "Supply, install, and switch over 4 high-capacity main firewall pairs and 22 branch security gateways across Telangana Secretariat buildings. Set up a central management console and move existing security rules smoothly without breaking office internet access. Provide 5 years of 24x7 support with hardware replacement within 4 hours.",
    department: "National Informatics Centre Services Inc. (NICSI) — State Unit",
    location: "Hyderabad, Telangana",
    state: "Telangana",
    estimatedValueLakhs: 490,
    publishedDate: "2026-12-11",
    preBidDate: "2026-12-17",
    deadlineDate: "2026-12-29",
    aiSummary:
      "Network firewall upgrade across 22 Telangana government buildings via NICSI (National Informatics Centre Services Inc.). Normally requires ₹4 Cr turnover and ISO 27001 security certification, but the tender explicitly allows a Startup or SI (System Integrator) to borrow the manufacturer's credentials by submitting a joint MAF (Manufacturer Authorization Form) and support letter.",
    requirements: {
      minAvgTurnoverLakhs: 400,
      minSimilarWorkCount: 2,
      minSingleWorkValueLakhs: 150,
      emdAmountLakhs: 9.8,
      pbgPercent: 5,
      bidValidityDays: 180,
      portalHeaderStartupExempt: false,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: false,
      experienceWaiverAllowed: false,
      emdWaiverAllowed: true,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: true,
      acceptedOems: ["Fortinet", "Palo Alto", "Cisco"],
      mandatoryCerts: ["ISO 27001"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: false,
      minNetWorthLakhs: 50,
      officePostAwardAllowed: true,
      preBidOpen: true,
    },
    boq: [
      {
        id: "BOQ-5.1",
        itemName: "High-Availability Core NGFW Appliances (40 Gbps Threat Throughput)",
        category: "Hardware",
        qty: 4,
        unit: "Pairs (HA)",
        specSummary: "NSS/ICSA certified, SSL inspection, 5-Yr UTM + 24x7 TAC support",
        preferredOem: "Fortinet",
      },
      {
        id: "BOQ-5.2",
        itemName: "Branch SD-WAN Edge Security Appliances",
        category: "Hardware",
        qty: 22,
        unit: "Nos",
        specSummary: "Dual LTE/Fiber failover, zero-touch provisioning",
        preferredOem: "Fortinet",
      },
      {
        id: "BOQ-5.3",
        itemName: "Centralized Security Orchestrator & 5-Yr Managed Support",
        category: "Services",
        qty: 60,
        unit: "Months",
        specSummary: "4-hour hardware replacement SLA, policy migration",
      },
    ],
    clauses: [
      {
        id: "CL-5A",
        parameterId: "P8",
        clauseRef: "NICSI RFP Sec IV, Cl. 6.5",
        pageNumber: 16,
        policyRef: "NICSI OEM Backed SI Pathway",
        excerpt: "Where an Authorized Partner / Startup SI lacks standalone ₹4 Cr turnover or ISO 27001, the credentials of the participating OEM may be considered provided a binding tripartite MAF & back-to-back SLA letter is enclosed.",
      },
      {
        id: "CL-5B",
        parameterId: "P6",
        clauseRef: "NICSI RFP Cl. 3.2",
        pageNumber: 7,
        policyRef: "GFR 2017 Rule 170(i)",
        excerpt: "EMD of ₹9.80 Lakhs exempted for valid Udyam MSEs and DPIIT Startups.",
      },
    ],
    updates: [],
    complianceChecklist: [
      { clauseRef: "Sec IV Cl. 6.5", requirement: "Tripartite OEM MAF & SLA Backing Letter", documentRequired: "Signed Fortinet/Palo Alto/Cisco MAF + OEM Credential Pack" },
      { clauseRef: "Cl. 3.2", requirement: "Bid Securing Declaration", documentRequired: "DPIIT/Udyam Cert + Signed Declaration" },
    ],
  },
  {
    id: "tnd-06",
    tenderNumber: "GEM/2026/B/5519087",
    portal: "GeM",
    domain: "Cybersecurity & SOC",
    title: "State Cyber Cell 24x7 SOC Monitoring, SIEM & Threat Hunting Operations",
    briefSynopsis:
      "Run a 3-year 24x7 cybersecurity monitoring center for Gujarat IT Dept; the GeM (Government e-Marketplace) header says Startups are exempt, but page 19 forbids waivers—ask for clarification before bidding.",
    scopeOfWorkBrief:
      "Set up central cyber-monitoring software capable of collecting and analyzing security logs from 4,000 government computers for 365 days. Station 12 trained cybersecurity analysts in Gandhinagar to monitor threats round-the-clock for 3 years. Create automated incident response steps and monthly security health reports.",
    department: "Directorate of Information Technology, Govt. of Gujarat",
    location: "Gandhinagar, Gujarat",
    state: "Gujarat",
    estimatedValueLakhs: 425,
    publishedDate: "2026-12-14",
    preBidDate: "2026-12-17",
    deadlineDate: "2026-12-24",
    aiSummary:
      "Set up and run a 24x7 cybersecurity operations center covering 4,000 computers. WATCH OUT: Page 1 on GeM shows Startup & MSE waivers are enabled, but the buyer's ATC (Additional Terms & Conditions) Clause 9.4 on Page 19 requires 3 past projects without any exemption. Submit a pre-bid question before spending money or submitting EMD (Earnest Money Deposit).",
    requirements: {
      minAvgTurnoverLakhs: 600,
      minSimilarWorkCount: 3,
      minSingleWorkValueLakhs: 150,
      emdAmountLakhs: 8.5,
      pbgPercent: 5,
      bidValidityDays: 120,
      portalHeaderStartupExempt: true,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: true,
      experienceWaiverAllowed: true,
      emdWaiverAllowed: true,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: [],
      mandatoryCerts: ["ISO 9001"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: true,
      conflictExplanation:
        "GeM (Government e-Marketplace) page 1 lists Startup & MSE (Micro/Small Enterprise) waivers as YES, but the buyer's ATC (Additional Terms & Conditions) Clause 9.4 on Page 19 insists on 3 completed government cybersecurity projects of ₹1.5 Cr+ with zero relaxation. Ask the buyer in writing before bidding.",
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: false,
      minNetWorthLakhs: 0,
      officePostAwardAllowed: true,
      preBidOpen: true,
    },
    boq: [
      {
        id: "BOQ-6.1",
        itemName: "Enterprise SIEM & SOAR Platform Subscription",
        category: "Software",
        qty: 5000,
        unit: "EPS",
        specSummary: "365-day hot log retention, automated incident playbooks",
      },
      {
        id: "BOQ-6.2",
        itemName: "24x7 SOC Analysts (L1/L2/Threat Hunter)",
        category: "Services",
        qty: 12,
        unit: "Resources x 36M",
        specSummary: "CEH/SOC certified analysts stationed at Gandhinagar SOC",
      },
    ],
    clauses: [
      {
        id: "CL-6A",
        parameterId: "P2",
        clauseRef: "GeM Bid Summary Page 1",
        pageNumber: 1,
        policyRef: "GeM Portal Startup/MSE Flag",
        excerpt: "MSE Exemption for Years of Experience and Turnover: YES | Startup Exemption for Years of Experience and Turnover: YES.",
      },
      {
        id: "CL-6B",
        parameterId: "P5",
        clauseRef: "Buyer ATC Cl. 9.4 (CONFLICT)",
        pageNumber: 19,
        policyRef: "DoE OM 20.09.2016 Para 4 (Criticality Override Check)",
        excerpt: "Notwithstanding standard portal flags, bidder must have executed minimum 3 State/Central Govt SOC projects of ₹1.50 Cr each in last 5 years without any relaxation.",
        notes: "Page 1 GeM setting allows Startup waivers, while Page 19 Buyer ATC blocks them—buyer clarification is needed.",
      },
    ],
    updates: [
      {
        id: "UPD-6.1",
        date: "2026-12-13",
        corrigendumNo: "Pre-Bid Notice",
        type: "Date Extension",
        summary: "Pre-bid query window extended till 17 Dec 2026 16:00 IST for ATC Clause 9 representations.",
        impactOnStartup: "Neutral",
      },
    ],
    complianceChecklist: [
      { clauseRef: "ATC Cl. 9.4", requirement: "Pre-Bid Clarification / 3 Govt SOC WOs", documentRequired: "Submit Pre-Bid Query challenging Cl. 9.4 vs Page 1" },
      { clauseRef: "Sec II Cl. 4", requirement: "ISO 9001 & SOC Staffing Plan", documentRequired: "ISO 9001 + Proposed Team CVs" },
    ],
  },
  {
    id: "tnd-07",
    tenderNumber: "STATE/KA/2026/HLTH-302",
    portal: "State eProcure",
    domain: "Network & Firewall",
    title: "District Hospital Campus Wi-Fi 6, Structured Cabling & IP Surveillance",
    briefSynopsis:
      "Install 180 Wi-Fi 6 hotspots and network switches across 6 Karnataka hospitals; Startups get turnover and experience waivers, but confirm whether ISO 27001 can be submitted after winning.",
    scopeOfWorkBrief:
      "Survey signal coverage and install 180 modern Wi-Fi 6 access points plus 36 network switches across 6 Karnataka district hospitals. Lay structured network cabling, separate hospital staff and visitor networks safely, and connect everything to a central controller. Complete acceptance testing, staff training, and 3 years of on-site warranty support.",
    department: "Karnataka State Health & Family Welfare Society",
    location: "Hubballi & Belagavi, Karnataka",
    state: "Karnataka",
    estimatedValueLakhs: 210,
    publishedDate: "2026-12-03",
    preBidDate: "2026-12-18",
    deadlineDate: "2026-12-26",
    aiSummary:
      "Campus Wi-Fi and switching upgrade across 6 district hospitals. Startups get waivers on turnover and prior work orders, but one section asks for ISO 27001 security certification upfront while an annexure gives Karnataka Startups 60 days after LoA (Letter of Award) to obtain it.",
    requirements: {
      minAvgTurnoverLakhs: 80,
      minSimilarWorkCount: 1,
      minSingleWorkValueLakhs: 60,
      emdAmountLakhs: 4.2,
      pbgPercent: 5,
      bidValidityDays: 90,
      portalHeaderStartupExempt: true,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: true,
      experienceWaiverAllowed: true,
      emdWaiverAllowed: true,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: ["Cisco", "Hikvision", "Fortinet"],
      mandatoryCerts: ["ISO 9001", "ISO 27001"],
      certWaivableForStartup: true,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: true,
      clarificationExplanation:
        "Page 11 makes ISO 27001 look mandatory when submitting your bid, whereas Annexure-B (Page 24) suggests Startups can submit it within 60 days after receiving the LoA (Letter of Award). Send a quick pre-bid query to confirm.",
      requiresClassILocalContent: false,
      minNetWorthLakhs: 0,
      requiredStateOffice: "Karnataka",
      officePostAwardAllowed: true,
      preBidOpen: true,
    },
    boq: [
      {
        id: "BOQ-7.1",
        itemName: "Indoor Wi-Fi 6 Dual-Band Access Points",
        category: "Hardware",
        qty: 180,
        unit: "Nos",
        specSummary: "802.11ax, WPA3, cloud/controller managed",
      },
      {
        id: "BOQ-7.2",
        itemName: "24-Port L2 Managed PoE+ Access Switches",
        category: "Hardware",
        qty: 36,
        unit: "Nos",
        specSummary: "370W PoE budget, 10G SFP+ uplinks",
      },
    ],
    clauses: [
      {
        id: "CL-7A",
        parameterId: "P5",
        clauseRef: "Sec III Cl. 7.2 vs Annx-B",
        pageNumber: 11,
        policyRef: "KTPP Startup Relaxation Guidelines",
        excerpt: "Bidder shall hold valid ISO 27001 certificate (Pg 11); Startups registered in Karnataka may submit self-declaration for ISO 27001 compliance within 60 days of LoA (Pg 24).",
      },
    ],
    updates: [],
    complianceChecklist: [
      { clauseRef: "Sec III Cl. 7.2", requirement: "ISO 27001 Timing Confirmation", documentRequired: "Pre-Bid Query OR ISO 27001 Certificate" },
      { clauseRef: "Sec II Cl. 3", requirement: "Startup Turnover & Exp Waiver", documentRequired: "DPIIT Certificate + Exemption Undertaking" },
    ],
  },
  {
    id: "tnd-08",
    tenderNumber: "STATE/MH/2026/UDD-719",
    portal: "State eProcure",
    domain: "e-Governance & Software",
    title: "Municipal e-Office Thin Clients, Aadhaar Biometric Scanners & Smart Cards",
    briefSynopsis:
      "Supply 350 office thin-client computers and 400 certified biometric scanners for Maharashtra cities; fee and experience waivers apply ONLY to Udyam MSEs (Micro & Small Enterprises), not Startup-only firms.",
    scopeOfWorkBrief:
      "Deliver and install 350 compact e-Office desktop terminals with 21.5-inch monitors and 400 Aadhaar fingerprint scanners certified by STQC (Standardisation Testing and Quality Certification) across city offices. Configure device drivers and security settings at staff desks. Provide 3 years of on-site replacement warranty and helpdesk support.",
    department: "Directorate of Municipal Administration, Govt. of Maharashtra",
    location: "Navi Mumbai, Maharashtra",
    state: "Maharashtra",
    estimatedValueLakhs: 145,
    publishedDate: "2026-12-14",
    preBidDate: "2026-12-19",
    deadlineDate: "2026-12-28",
    aiSummary:
      "Supply of 350 office computers and 400 Aadhaar fingerprint scanners. IMPORTANT DIFFERENCE: Waivers here apply ONLY to businesses with a matching Udyam MSE (Micro & Small Enterprise) registration—having a DPIIT (Startup India) certificate alone does not unlock exemptions on this State tender.",
    requirements: {
      minAvgTurnoverLakhs: 100,
      minSimilarWorkCount: 1,
      minSingleWorkValueLakhs: 50,
      emdAmountLakhs: 2.9,
      pbgPercent: 3,
      bidValidityDays: 90,
      portalHeaderStartupExempt: false,
      portalHeaderMseExempt: true,
      turnoverWaiverAllowed: true,
      experienceWaiverAllowed: true,
      emdWaiverAllowed: true,
      mseOnlyExemption: true,
      requiresUdyamNicMatch: true,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: [],
      mandatoryCerts: ["ISO 9001"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: true,
      minNetWorthLakhs: 0,
      officePostAwardAllowed: true,
      preBidOpen: true,
    },
    boq: [
      {
        id: "BOQ-8.1",
        itemName: "Linux/Embedded e-Office Thin Clients with 21.5\" Monitor",
        category: "Hardware",
        qty: 350,
        unit: "Sets",
        specSummary: "Quad-core ARM/x86, 8GB RAM, 64GB eMMC, dual display",
      },
      {
        id: "BOQ-8.2",
        itemName: "UIDAI STQC L1 Registered Biometric Fingerprint Scanners",
        category: "Hardware",
        qty: 400,
        unit: "Nos",
        specSummary: "UIDAI L1 RD Service certified, USB Type-C/A",
      },
    ],
    clauses: [
      {
        id: "CL-8A",
        parameterId: "P7",
        clauseRef: "RFP Sec II, Cl. 5.2",
        pageNumber: 14,
        policyRef: "Public Procurement Policy for MSEs Order 2012",
        excerpt: "Prior turnover (₹1 Cr) and experience (1 WO of ₹50L) relaxation is extended ONLY to Udyam-registered Micro & Small Enterprises whose NIC code covers IT/Electronics supply (2620/6201). Non-MSE DPIIT Startups are NOT covered under this State policy circular.",
      },
    ],
    updates: [],
    complianceChecklist: [
      { clauseRef: "Sec II Cl. 5.2", requirement: "Udyam MSE Certificate with NIC Match", documentRequired: "Udyam Registration PDF (Micro/Small)" },
      { clauseRef: "Sec III Cl. 2", requirement: "UIDAI L1 & MII Class-I Declaration", documentRequired: "STQC L1 Approval + Class-I Self Cert" },
    ],
  },
  {
    id: "tnd-09",
    tenderNumber: "BECIL/2026/CYB/088",
    portal: "BECIL",
    domain: "Cybersecurity & SOC",
    title: "Critical Telecom & Power Grid Red-Teaming & Vulnerability Assessment",
    briefSynopsis:
      "Cybersecurity testing across 6 critical telecom and power sites for BECIL; requires active CERT-In (Indian Computer Emergency Response Team) empanelment and ₹3 Cr turnover with no Startup exemptions.",
    scopeOfWorkBrief:
      "Perform authorized simulated cyber-attacks and safety audits across 6 critical telecom and power-grid sites. Test 24 web, mobile, and telecom applications for security flaws and verify fixes after remediation. Issue formal safety-clearance certificates and action reports.",
    department: "Broadcast Engineering Consultants India Ltd. (BECIL)",
    location: "New Delhi",
    state: "Delhi",
    estimatedValueLakhs: 310,
    publishedDate: "2026-12-01",
    preBidDate: "2026-12-09",
    deadlineDate: "2026-12-21",
    aiSummary:
      "High-security cybersecurity audit for critical power and telecom systems. Because this involves national infrastructure, the buyer removes all Startup and MSE (Micro/Small Enterprise) waivers and requires your firm to be directly empanelled by CERT-In (Indian Computer Emergency Response Team).",
    requirements: {
      minAvgTurnoverLakhs: 300,
      minSimilarWorkCount: 2,
      minSingleWorkValueLakhs: 100,
      emdAmountLakhs: 6.2,
      pbgPercent: 5,
      bidValidityDays: 120,
      portalHeaderStartupExempt: false,
      portalHeaderMseExempt: false,
      turnoverWaiverAllowed: false,
      experienceWaiverAllowed: false,
      emdWaiverAllowed: false,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: false,
      oemMafSupported: false,
      acceptedOems: [],
      mandatoryCerts: ["ISO 27001", "CERT-In Empanelled"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: true,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: false,
      minNetWorthLakhs: 100,
      officePostAwardAllowed: true,
      preBidOpen: false,
    },
    boq: [
      {
        id: "BOQ-9.1",
        itemName: "CERT-In Compliant SCADA/OT Red-Teaming Audit",
        category: "Services",
        qty: 6,
        unit: "Sites",
        specSummary: "IEC 62443 / NCIIPC security audit with Safe-to-Host certificates",
      },
      {
        id: "BOQ-9.2",
        itemName: "Web, API & Core Telecom VAPT Retesting",
        category: "Services",
        qty: 24,
        unit: "Applications",
        specSummary: "OWASP Top-10, 3GPP security compliance, executive remediation report",
      },
    ],
    clauses: [
      {
        id: "CL-9A",
        parameterId: "P4",
        clauseRef: "BECIL RFP Cl. 2.1 & 4.5",
        pageNumber: 6,
        policyRef: "DoE OM 20.09.2016 Para 4 (Critical Security Override)",
        excerpt: "Bidder must hold valid CERT-In Empanelment on bid submission date. Given critical national security & NCIIPC audit mandate, no relaxation of prior experience, turnover, or CERT-In status is permitted for Startups/MSEs.",
      },
    ],
    updates: [
      {
        id: "UPD-9.1",
        date: "2026-12-10",
        corrigendumNo: "Corrigendum-01",
        type: "PQ Clarification",
        summary: "Reaffirmed that consortium bidding with a CERT-In firm is disallowed; sole bidder must be CERT-In empanelled.",
        impactOnStartup: "Restrictive",
      },
    ],
    complianceChecklist: [
      { clauseRef: "Cl. 2.1", requirement: "Valid CERT-In Empanelment Letter", documentRequired: "CERT-In Active Panel Notification" },
      { clauseRef: "Cl. 4.5", requirement: "₹3 Cr Avg Turnover & 2 Audit WOs ≥ ₹1 Cr", documentRequired: "Audited Balance Sheets & Work Completion Certs" },
    ],
  },
  {
    id: "tnd-10",
    tenderNumber: "CPPP/2026/MOD-DC/401",
    portal: "CPPP",
    domain: "Cloud & Data Center",
    title: "Tier-III Core Data Center Hyperconverged Infrastructure (HCI) Appliance Supply",
    briefSynopsis:
      "24 high-speed data center server nodes and network switches for Defence Data Systems; strictly OEM-only bidding—resellers, System Integrators, and Startups cannot apply even with an authorization letter.",
    scopeOfWorkBrief:
      "Manufacture, deliver, rack-install, and stress-test 24 high-speed all-flash server nodes and 6 high-speed data center network switches. Set up virtualization clustering, backup network links, and monitoring dashboards with the buyer's team. Provide 5 years of direct manufacturer on-site hardware support and software updates.",
    department: "Defence Research & Data Systems Directorate",
    location: "Pune, Maharashtra",
    state: "Maharashtra",
    estimatedValueLakhs: 850,
    publishedDate: "2026-12-04",
    preBidDate: "2026-12-15",
    deadlineDate: "2026-12-30",
    aiSummary:
      "Turnkey supply of 24 enterprise data center server nodes. STRICT OEM-ONLY GATE: Only the actual hardware manufacturer (OEM) may submit a bid—dealers, System Integrators, and Startups using a MAF (Manufacturer Authorization Form) are automatically disqualified.",
    requirements: {
      minAvgTurnoverLakhs: 800,
      minSimilarWorkCount: 2,
      minSingleWorkValueLakhs: 300,
      emdAmountLakhs: 17.0,
      pbgPercent: 5,
      bidValidityDays: 180,
      portalHeaderStartupExempt: false,
      portalHeaderMseExempt: false,
      turnoverWaiverAllowed: false,
      experienceWaiverAllowed: false,
      emdWaiverAllowed: false,
      mseOnlyExemption: false,
      requiresUdyamNicMatch: false,
      oemOnlyTender: true,
      oemMafSupported: false,
      acceptedOems: [],
      mandatoryCerts: ["ISO 9001", "ISO 27001"],
      certWaivableForStartup: false,
      requiresCertInEmpanelment: false,
      conflictingClauseDetected: false,
      ambiguousClarificationNeeded: false,
      requiresClassILocalContent: true,
      minNetWorthLakhs: 200,
      officePostAwardAllowed: false,
      preBidOpen: true,
    },
    boq: [
      {
        id: "BOQ-10.1",
        itemName: "All-NVMe Hyperconverged Compute & Storage Nodes",
        category: "Hardware",
        qty: 24,
        unit: "Nodes",
        specSummary: "Dual 64-core EPYC/Xeon, 1TB RAM, 60TB raw NVMe per node",
      },
      {
        id: "BOQ-10.2",
        itemName: "25/100GbE Top-of-Rack Leaf/Spine Switching Fabric",
        category: "Hardware",
        qty: 6,
        unit: "Switches",
        specSummary: "Non-blocking lossless Ethernet, redundant PSUs",
      },
    ],
    clauses: [
      {
        id: "CL-10A",
        parameterId: "P8",
        clauseRef: "RFP Sec I, Cl. 3.1",
        pageNumber: 8,
        policyRef: "Direct OEM Procurement Clause",
        excerpt: "Only Original Equipment Manufacturers (OEMs) of the quoted HCI server hardware may submit bids directly. Bids from authorized dealers, channel partners, system integrators, or startups via MAF shall be summarily rejected.",
      },
    ],
    updates: [],
    complianceChecklist: [
      { clauseRef: "Sec I Cl. 3.1", requirement: "OEM Manufacturing Proof & Direct Bid", documentRequired: "Factory Registration / OEM Self-Declaration" },
    ],
  },
];

function buildMockSynopsisFields(
  tender: Omit<Tender, "officialDocuments" | "synopsisFields">,
  docs: OfficialDocument[]
): BidSynopsisPdfFields {
  const req = tender.requirements;
  const estStr = tender.estimatedValueLakhs
    ? `₹${tender.estimatedValueLakhs} Lakhs`
    : "Not mentioned";
  const emdStr = req.emdAmountLakhs
    ? `₹${req.emdAmountLakhs} Lakhs`
    : "₹0 / Exempted";
  const pbgAmt = tender.estimatedValueLakhs
    ? `₹${((tender.estimatedValueLakhs * req.pbgPercent) / 100).toFixed(2)} Lakhs`
    : "As per award value";

  return {
    tenderType:
      tender.portal === "GeM"
        ? "Open e-Tender (GeM Two-Packet Bid)"
        : "Open e-Tender (Two-Bid System: Technical + Commercial)",
    tenderIssuingAuthority: tender.department,
    region: tender.state,
    organisationName: tender.department,
    bidOpeningDate: tender.deadlineDate
      ? `${tender.deadlineDate} (17:30 IST)`
      : "Not mentioned",
    itemCategory: tender.domain,
    emdInFavour: `Tender Inviting Authority, ${tender.department}`,
    emdValidity: `${req.bidValidityDays + 45} days from bid submission date`,
    evaluationMethod:
      tender.domain === "Cloud & Data Center" ||
      tender.domain === "Cybersecurity & SOC"
        ? "QCBS / Technical Qualification + L1 Financial"
        : "L1 Lowest Technically Acceptable Bid",
    eTenderFeeWithTax:
      tender.portal === "GeM"
        ? "Nil (GeM Portal)"
        : "₹5,900 (incl. 18% GST) — Exempted for MSE/Startup",
    paymentModeOfEmd: "e-Bank Guarantee / NEFT / RTGS / Insurance Surety Bond",
    bankGuarantee: `Performance Bank Guarantee @ ${req.pbgPercent}% (${pbgAmt})`,
    consortium:
      tender.id === "tnd-09" || tender.id === "tnd-10"
        ? "Not Allowed (Sole Bidder Only)"
        : req.oemMafSupported
          ? "OEM Tripartite MAF Backing Permitted"
          : "Not Required / Sole Bidder Preferred",
    preBidMeetingDateTime: tender.preBidDate
      ? `${tender.preBidDate} at 11:30 IST (Online / VC)`
      : "Not mentioned",
    lastDateOfTechnicalQuery: tender.preBidDate ?? "Not mentioned",
    contactDetails: `Procurement Cell, ${tender.department}, ${tender.location}`,
    tenderSubmissionMode: `Online via ${tender.portal} e-Procurement Portal`,
    emdExemption: req.emdWaiverAllowed
      ? `Yes — Exempted for DPIIT Startups & Udyam MSEs under GFR Rule 170(i) (vs ${emdStr})`
      : "No — Mandatory EMD required for all bidders",
    pbgDetails: `${req.pbgPercent}% of Contract Value (${pbgAmt}), valid for contract duration + 60 days`,
    jvAllowedOrNot: "Not Allowed",
    eligibilityTechnical: `${
      req.minSimilarWorkCount > 0
        ? `Min ${req.minSimilarWorkCount} similar work order(s) ≥ ₹${req.minSingleWorkValueLakhs} L`
        : "No prior work order count mandated"
    }; Certs: ${req.mandatoryCerts.join(", ") || "Standard"}; ${
      req.experienceWaiverAllowed
        ? "Prior experience waived for Startups/MSEs."
        : req.oemMafSupported
          ? "OEM credentials accepted via MAF."
          : "No experience relaxation."
    }`,
    eligibilityFinancial: `${
      req.minAvgTurnoverLakhs > 0
        ? `Min Avg Annual Turnover: ₹${req.minAvgTurnoverLakhs} L over last 3 FYs`
        : "No minimum turnover threshold"
    }; Positive Net Worth (${req.minNetWorthLakhs > 0 ? `Min ₹${req.minNetWorthLakhs} L` : "Mandatory"}); ${
      req.turnoverWaiverAllowed
        ? "Turnover waived for eligible Startups/MSEs."
        : "Turnover waiver not permitted."
    }`,
    deliveryTimelines:
      tender.domain === "IT Infra & SI" || tender.domain === "Cybersecurity & SOC"
        ? "45 days supply & commissioning + 36 months SLA/O&M"
        : "60 days delivery & installation + 36 months support",
    paymentTerms:
      "60% on delivery & inspection, 20% on Go-Live/UAT, 20% quarterly over SLA period",
    qcbs:
      tender.id === "tnd-03" || tender.id === "tnd-06"
        ? "Yes (70:30 Technical-to-Commercial QCBS)"
        : "No (L1 on technically qualified bids)",
    msePreference: req.portalHeaderMseExempt || req.mseOnlyExemption ? "Yes (25% / L1+15%)" : "No",
    reservedForMii: req.requiresClassILocalContent
      ? "Yes — Class-I Local Suppliers (≥50% local content)"
      : "No (Standard MII preference applies)",
    miiPreference: "Yes (DPIIT PPP-MII Order 2017)",
    msmeMseExemption: req.mseOnlyExemption
      ? "State/Central MSE-Only Relaxation (Udyam Micro/Small with matching NIC code)"
      : req.turnoverWaiverAllowed || req.experienceWaiverAllowed
        ? "Central/State Startup & MSE Relaxation Enabled"
        : "Not Applicable",
    arbitrationClause:
      "Arbitration & Conciliation Act, 1996 (Jurisdiction: High Court of " +
      tender.state +
      ")",
    terminationClause:
      "30 days written notice for default/non-performance or convenience with PBG forfeiture on breach",
    manpowerOm:
      tender.id === "tnd-01" || tender.id === "tnd-06"
        ? "Mandatory dedicated onsite engineers as per BOQ"
        : "Optional / Remote + on-call L2/L3 escalation support",
    reverseAuction:
      tender.portal === "GeM" ? "Yes (GeM Reverse Auction post-technical)" : "No",
    localContentPercent: req.requiresClassILocalContent
      ? "Minimum 50% Local Content (Class-I)"
      : "Minimum 20% Local Content (Class-II or above)",
    warranty: "36 months comprehensive onsite OEM warranty",
    sla: "99.5% uptime; 4-hr response / NBD hardware replacement",
    defectLiabilityPeriod: "12 months post-commissioning / concurrent with warranty",
    liquidatedDamagesClause:
      "0.5% of delayed portion per week of delay, capped at 10% of total contract value",
    priceVariation: "Fixed-price contract; no price escalation allowed",
    penaltyClause:
      "SLA breach deduction @ 1%–5% of quarterly AMC/O&M invoice",
    hurdles: req.conflictingClauseDetected
      ? req.conflictExplanation
      : req.ambiguousClarificationNeeded
        ? req.clarificationExplanation
        : req.oemOnlyTender
          ? "OEM-only gate bars SIs/Startups"
          : "Standard compliance & MAF readiness",
    permissionsRequired: req.requiredStateOffice
      ? `Local support office in ${req.requiredStateOffice} + OEM MAF`
      : req.acceptedOems.length > 0
        ? `Tender-specific OEM MAF (${req.acceptedOems.join("/")})`
        : "Standard GST / DPIIT / Udyam certificates",
    itemDetails: `${tender.boq.map((b) => `${b.itemName} (${b.qty} ${b.unit})`).join("; ")} (Est: ${estStr})`,
    downloadedFrom: docs[0]?.sourcePortalUrl ?? tender.portal,
  };
}

export const MOCK_TENDERS: Tender[] = RAW_MOCK_TENDERS.map((tender) => {
  const officialDocuments = buildStandardOfficialDocs(tender);
  return {
    ...tender,
    officialDocuments,
    synopsisFields: buildMockSynopsisFields(tender, officialDocuments),
  };
});
