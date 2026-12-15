export interface ProcurementPolicy {
  id: string;
  title: string;
  issuingAuthority: string;
  notificationNumber: string;
  issueDate: string;
  effectiveDate: string;
  version: string;
  applicability: string;
  exclusions: string;
  officialSourceUrl: string;
}

export const GOI_PROCUREMENT_POLICIES: ProcurementPolicy[] = [
  {
    id: "pol-doe-2016",
    title: "Relaxation of Prior Turnover & Experience for Startups",
    issuingAuthority: "Department of Expenditure (DoE), Ministry of Finance",
    notificationNumber: "OM No. F.20/2/2014-PPD(Pt.)",
    issueDate: "2016-09-20",
    effectiveDate: "2016-09-20",
    version: "v1.0 (Active)",
    applicability:
      "Central Ministries, Departments, and CPSEs may relax condition of prior turnover and prior experience for DPIIT-recognized Startups (and MSEs) in public procurement.",
    exclusions:
      "Subject to meeting quality & technical specifications. Para 4 allows procuring entities to withhold relaxations for critical safety, security, or life-saving procurements (e.g., CERT-In / defence hardware).",
    officialSourceUrl: "https://doe.gov.in/procurement-policy-divisions",
  },
  {
    id: "pol-gfr-2017",
    title: "General Financial Rules (GFR) 2017 — Rules 170(i) & 173(i)",
    issuingAuthority: "Ministry of Finance, Government of India",
    notificationNumber: "GFR 2017 Rules 170(i) & 173(i)",
    issueDate: "2017-03-08",
    effectiveDate: "2017-03-08",
    version: "2017 Ed. (Amended 2024)",
    applicability:
      "Rule 170(i) exempts MSEs and DPIIT Startups from Earnest Money Deposit (EMD / Bid Security), substituting a Bid Securing Declaration. Rule 173(i) codifies transparent, non-discriminatory PQ relaxations.",
    exclusions:
      "Exempted bidders must still submit Performance Security (PBG) upon contract award unless specifically waived.",
    officialSourceUrl: "https://doe.gov.in/general-financial-rules",
  },
  {
    id: "pol-dpiit-2019",
    title: "DPIIT Startup Recognition & Eligibility Criteria",
    issuingAuthority: "Department for Promotion of Industry & Internal Trade",
    notificationNumber: "G.S.R. 127(E)",
    issueDate: "2019-02-19",
    effectiveDate: "2019-02-19",
    version: "G.S.R. 127(E)",
    applicability:
      "Entity remains a Startup up to 10 years from incorporation/registration if annual turnover has not exceeded ₹100 Cr in any financial year and it works towards innovation/scalable tech.",
    exclusions:
      "Entities formed by splitting up or reconstructing an existing business are ineligible; DPIIT certificate does NOT automatically confer Udyam MSE status.",
    officialSourceUrl: "https://www.startupindia.gov.in/",
  },
  {
    id: "pol-mse-2012",
    title: "Public Procurement Policy for Micro & Small Enterprises (MSEs)",
    issuingAuthority: "Ministry of MSME, Government of India",
    notificationNumber: "S.O. 581(E) & 2018 Amendment S.O. 5670(E)",
    issueDate: "2012-03-23",
    effectiveDate: "2012-04-01",
    version: "Amended Nov 2018",
    applicability:
      "Mandates minimum 25% annual procurement from Micro and Small Enterprises (Udyam registered), including tender fee/EMD waivers and L1+15% price preference.",
    exclusions:
      "Applies strictly to Micro & Small enterprises (NOT Medium enterprises) and ONLY for goods/services matching the enterprise's registered Udyam NIC activity codes. Does NOT cover non-MSE DPIIT Startups.",
    officialSourceUrl: "https://msme.gov.in/public-procurement-policy",
  },
  {
    id: "pol-gem-gtc",
    title: "GeM General Terms & Conditions (GTC) — Clause 4(xiii)",
    issuingAuthority: "Government e-Marketplace (GeM)",
    notificationNumber: "GeM GTC v4.0 Cl. 4(xiii)",
    issueDate: "2024-06-01",
    effectiveDate: "2024-06-01",
    version: "v4.0 (2026 Active)",
    applicability:
      "GeM bids expose explicit buyer flags for MSE and Startup Experience/Turnover Exemption. When enabled without conflicting ATC overrides, bidders upload DPIIT/Udyam proof in the GeM portal.",
    exclusions:
      "Buyers frequently insert contradictory Additional Terms & Conditions (ATC) restricting exemptions; always scan ATC PDFs alongside GeM summary flags (S6 check).",
    officialSourceUrl: "https://gem.gov.in/termsCondition",
  },
  {
    id: "pol-mii-2017",
    title: "Public Procurement (Preference to Make in India) Order",
    issuingAuthority: "DPIIT, Ministry of Commerce & Industry",
    notificationNumber: "No. P-45021/2/2017-PP (BE-II)",
    issueDate: "2017-06-15",
    effectiveDate: "2020-09-16",
    version: "Rev. 16 Sep 2020",
    applicability:
      "Categorizes suppliers into Class-I (≥50% local content), Class-II (20–50%), and Non-Local (<20%). Many MeitY/CCTV/IT tenders restrict participation to Class-I Local Suppliers.",
    exclusions:
      "Local content self-certification (or CA certificate above ₹10 Cr) is mandatory even for DPIIT Startups; imported hardware without local value addition fails Class-I gates.",
    officialSourceUrl: "https://dpiit.gov.in/public-procurements",
  },
];
