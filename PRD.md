# TenderIQ AI — Product Requirements Document (`PRD.md`)

> **Version:** 1.0  
> **Product:** TenderIQ AI — AI-Powered Indian Government Tender Discovery, Eligibility Intelligence & Bid Preparation SaaS  
> **Target Market:** Indian IT, Cybersecurity, Surveillance/CCTV, and System Integration (SI) Companies — spanning **Zero-Experience DPIIT Startups / MSEs** and **Established SIs**.

---

## 1. Executive Summary & Problem Statement

Winning Indian public-sector IT and security contracts (via GeM, CPPP, NICSI, STPI, BECIL, and State eProcurement portals) is blocked by three systemic bottlenecks:
1. **Fragmented Discovery:** Relevant RFPs are scattered across central, state, and PSU portals with inconsistent naming and noisy keyword search.
2. **Eligibility Ambiguity for Startups & MSEs:** While GoI mandates prior turnover and prior experience relaxations for DPIIT Startups and MSEs (GFR 2017, DoE OMs, GeM GTC), procuring entities frequently embed **contradictory ATC/Special Conditions**, **MSE-only (non-Startup) clauses**, **OEM-only restrictions**, or **non-waivable technical certifications** (ISO 27001, CMMI, CERT-In). Simple keyword matching ("Startup Exemption: Yes") causes costly bid rejections or missed opportunities.
3. **High Bid-Preparation Overhead:** Extracting BOQs, building clause-by-clause compliance matrices, and drafting exemption undertakings and technical cover letters takes days per tender.

**TenderIQ AI** solves this with a deterministic + clause-evidence-backed **12-Parameter Eligibility Engine (`S1–S7`)**, unified multi-portal intelligence, a **Startup Opportunity Mode**, a **Growth Simulator**, and instant **Bid Document Prep**.

---

## 2. Target Personas

| Persona | Profile | Core Jobs-to-be-Done |
|---|---|---|
| **A. Zero-Experience DPIIT Startup / MSE** | 0–3 yrs old, ₹0–₹2 Cr turnover, 0–2 WOs, DPIIT & Udyam registered, OEM reseller ties | Find tenders legally winnable via prior-experience/turnover/EMD waivers; avoid trap clauses (`S6/S7`); generate compliant exemption undertakings. |
| **B. Scaling Tech SME / Niche Security SI** | 3–7 yrs old, ₹2–₹15 Cr turnover, few WOs, ISO 9001/27001, OEM MAF partners | Identify tenders where OEM support (`S5`) or experience relaxation (`S2`) bridges gaps; simulate what turnover/WO milestones unlock next tier. |
| **C. Established IT / SI Enterprise** | ₹15–₹250 Cr+ turnover, CMMI/CERT-In, large WOs | Fast multi-portal triage (`S1`), BOQ sizing, compliance matrix generation, and corrigendum/date-extension monitoring. |

---

## 3. Core Platform Capabilities

### 3.1 Multi-Portal Tender Discovery
- **Supported Portals:** `GeM`, `CPPP`, `State eProcure`, `NICSI`, `STPI`, `BECIL`.
- **Domains Covered:** Cybersecurity & SOC, Network & Perimeter Security, CCTV & Smart Surveillance, Cloud & Data Center, IT Infrastructure & System Integration, Application & e-Governance Software.
- **Filtering & Search:** Portal, Classification (`S1–S7`), Exemption Type (`Zero Experience`, `Turnover Waiver`, `EMD Waiver`, `OEM Support`), Domain, Estimated Value range, Closing window, and keyword search across title/department/ID/BOQ.

### 3.2 AI Bid Summary & BOQ Extraction
- Structured tender metadata: Tender ID, Portal, Issuing Ministry/Department, State/Location, Estimated Value (`₹`), EMD (`₹` + Exemption flag), PBG %, Bid Validity, Publishing Date, Pre-Bid Date, Submission Deadline.
- **BOQ Table:** Line items with Item Name, Category (Hardware / Software / Services / AMC), Quantity, Unit, and Key Technical/OEM Specification.

### 3.3 Compliance Matrix & Bid Document Generator
- **Phase 1 (Interactive Frontend MVP):** Dynamic template synthesis populated with the active Company/Startup profile + selected tender clauses, supporting live preview, clipboard copy, and local file download (`.txt` / `.md` / `.doc` print-ready format) for:
  1. **Clause-by-Clause Compliance Matrix**
  2. **Startup / MSE Exemption & Bid Security Undertaking** (citing DPIIT/Udyam numbers & GoI OMs)
  3. **Technical Bid Cover Letter**
- **Phase 2/3:** Native `.docx` and `.pdf` export with company letterhead & digital signature placeholders.

### 3.4 Corrigendum & Date-Extension Alerts
- Chronological update log per tender tracking:
  - Submission deadline extensions
  - Pre-bid clarification minutes (especially PQ relaxation confirmations)
  - BOQ quantity/spec revisions
- **Tracked & Alerts View:** Dedicated workspace view for bookmarked tenders, urgent deadlines (`≤ 5 days`), and active corrigenda.

---

## 4. Dedicated "Startup Opportunity Mode"

### 4.1 Company & Startup Eligibility Profile
Editable profile (persisted in `localStorage` in Phase 1; PostgreSQL in Phase 2) with real-time global recalculation across all views:
- **Legal & Registration:** Company Name, Incorporation Date, DPIIT Recognition Number & Active Status, DPIIT Sector, Udyam Registration Number & MSME Category (`Micro`, `Small`, `Medium`, `None`), Local Content / MII Class (`Class-I`, `Class-II`, `Non-Local`).
- **Financials:** 3-Year Audited Annual Turnover (`FY23-24`, `FY24-25`, `FY25-26` in ₹ Lakhs/Crores, auto-computed 3-yr average), Positive Net Worth flag.
- **Work Orders / Experience:** Structured list of past Government/Enterprise work orders (Project Title, Client/Department, Value in ₹ Lakhs, Domain, Completion Year).
- **Certifications:** `ISO 9001`, `ISO 27001`, `ISO 20000`, `CMMI Level 3`, `CMMI Level 5`, `CERT-In Empanelled`, `STQC Certified`.
- **OEM Partnerships (MAF Ready):** Selectable OEM authorizations (e.g., `Fortinet`, `Cisco`, `Palo Alto`, `Sophos`, `Hikvision`, `CP Plus`, `Dell`, `HPE`, `Microsoft`, `AWS/NIC Cloud`, `CrowdStrike`).
- **Founder & Key Personnel Experience:** Years of domain experience, key leadership certifications (e.g., CISM, CISSP, CCIE, PMP).

### 4.2 Independent 12-Parameter Evaluation Engine
> **Strict Rule:** Never mark a tender eligible based solely on header flags or keywords (e.g., `"Startup Exemption: Yes"`). Every tender is evaluated independently against the active company profile across **12 explicit parameters**, returning a deterministic **S1–S7 classification**, **0–100 Bid Readiness Score**, and **Clause-Level Evidence**.

| # | Parameter | Evaluation Logic |
|---|---|---|
| **P1** | **Entity Legal & Age Check** | Verifies DPIIT age (<10 yrs from incorporation), active DPIIT status, and valid Udyam MSE category if tender restricts benefits to MSEs. |
| **P2** | **Turnover Requirement & Waiver** | Checks company 3-yr avg turnover against RFP minimum; if below threshold, checks if RFP grants DPIIT/MSE turnover relaxation (DoE OM 20.09.2016 / GeM GTC). |
| **P3** | **Experience / Work Order Waiver** | Checks past work order count & single-order value (80%/50%/40% rule) against RFP PQ; if below, checks whether prior experience is waived for Startups/MSEs. |
| **P4** | **Quality & Technical Baseline** | Per DoE OM, relaxations are *subject to meeting quality & technical specifications*. Checks non-waivable certifications (`ISO 27001`, `CMMI`, `CERT-In`, `STQC`) and technical capacity. |
| **P5** | **Contradictory / Restrictive Clause Check** | Cross-checks portal/header relaxation flags against ATC/Special Conditions. Flags conflicts (e.g., GeM header = Yes, ATC Clause 9 = "No exemption due to critical SOC") as `S6` or `S7`. |
| **P6** | **EMD / Bid Security Waiver** | Checks GFR 2017 Rule 170(i) / GeM GTC EMD exemption for DPIIT Startups & MSEs, or Bid Securing Declaration requirement. |
| **P7** | **MSME vs. DPIIT Startup Scope** | Distinguishes tenders allowing **MSE-only** (Udyam with matching NIC code) vs. **DPIIT Startup-only** vs. **Both**. Prevents false positives for non-MSE Startups or >10yr MSEs. |
| **P8** | **OEM Authorization (MAF) & OEM-Only Gate** | Checks if bidder can qualify via valid OEM MAF + OEM credentials (`S5`), or if tender is strictly **OEM-only** (disqualifies non-OEM resellers/startups as `S7`). |
| **P9** | **Make in India (MII) & Local Content** | Verifies Class-I / Class-II local supplier requirement against company profile / OEM MII status. |
| **P10** | **Financial Solvency / Net Worth** | Checks positive net worth / bank solvency certificate requirements not waived by turnover exemption. |
| **P11** | **Local Support / State Presence** | Checks state/city office or post-award SLA service center feasibility. |
| **P12** | **Timeline & Pre-Bid Window** | Evaluates days remaining before submission deadline and whether the pre-bid clarification window is still open for `S6` ambiguities. |

### 4.3 S1–S7 Classification Definitions

| Code | Label | Trigger Condition |
|---|---|---|
| **S1** | **Fully Eligible** | Company meets all turnover, work order, certification, and technical rules *without* needing Startup/MSE relaxations. |
| **S2** | **Experience Exempt** | Company meets turnover & technical specs; qualifies via RFP waiver of prior experience/work orders for Startups/MSEs. |
| **S3** | **Turnover Exempt** | Company meets work order/technical specs; qualifies via RFP waiver of minimum annual turnover. |
| **S4** | **Combined Relaxations** | Company qualifies using *both* Turnover Waiver AND Experience Waiver (zero-turnover / zero-WO startup path) while meeting mandatory quality/technical baseline. |
| **S5** | **Eligible with OEM Support** | Company qualifies because RFP accepts OEM credentials/MAF (or requires OEM-backed MII/technical backing) and bidder holds matching OEM partnership. |
| **S6** | **Subject to Clarification** | Conflicting PQ vs. relaxation clauses, ambiguous MSE vs. Startup wording, or unclear certification timing; requires pre-bid query before bidding. |
| **S7** | **Not Eligible** | Hard disqualifier: OEM-only restriction, explicit DoE exemption override (e.g., CERT-In / national security), MSME-only when bidder lacks Udyam, or missing mandatory non-waivable cert. |

### 4.4 Evidence Report ("WHY THIS STARTUP CAN PARTICIPATE")
For every tender, the detail drawer surfaces:
- **Clause-by-Clause Evidence Table:** Exact RFP Clause ID, **Page Number**, **GoI Policy Reference** (e.g., *GFR 2017 Rule 170(i)*, *DoE OM F.20/2/2014-PPD(Pt.) dt. 20.09.2016*, *DPIIT G.S.R. 127(E)*, *GeM GTC Cl. 4(xiii)*), Verbatim Clause Quote, and Evaluation Outcome (`Pass`, `Exempt`, `Conditional`, `Fail`).
- **0–100 Bid Readiness Score:** Weighted composite score:
  - Commercial / PQ Eligibility (30 pts)
  - Technical & Certification Match (25 pts)
  - OEM & BOQ Readiness (20 pts)
  - EMD & Compliance Doc Readiness (15 pts)
  - Timeline & Ambiguity Penalty (-20 to +10 pts)
- **Compliance Gaps & Recommended Actions:** Concrete action items (e.g., *"Submit pre-bid clarification on ATC Clause 7.3 vs GeM Exemption flag before 18 Dec"*).

### 4.5 Startup Growth Simulator
Allows founders and SI leaders to benchmark how growth milestones unlock additional government tenders:
- **Scenario A:** `₹0 Turnover / 0 Work Orders` (Day-0 DPIIT Startup)
- **Scenario B:** `₹1 Cr Turnover / ₹50L Work Order` (Early Traction)
- **Scenario C:** `₹5 Cr Turnover / ₹2 Cr Work Order` (Growth SI)
- **Scenario D:** `₹10 Cr Turnover / ₹5 Cr Work Order` (Established MSE / Mid-Tier SI)
- Displays per-scenario: Eligible Tender Count (`S1–S5`), Total Addressable Opportunity Value (`₹ Cr`), S1–S7 distribution shift, and specific tenders newly unlocked compared to Scenario A / Current Profile.

---

## 5. Phase 1 MVP Scope & Mock Dataset Requirements

### 5.1 Phase 1 Deliverables
1. **Navigation Shell:** Collapsible Sidebar (`All Tenders`, `Startup Opportunities`, `Company Profile`, `Growth Simulator`, `Tracked & Alerts`), Top Bar, Slide-Over Detail Drawer.
2. **Dynamic Eligibility Recalculation:** Updating Turnover, Incorporation Date, DPIIT Status, Udyam Category, Certifications, OEM ties, or Work Orders in `Company Profile` immediately persists to `localStorage` and recalculates `S1–S7`, Readiness Scores, KPI strip metrics, and Evidence Reports across the entire app.
3. **Startup Opportunities Dashboard:** 4-card KPI strip (`Eligible Today`, `Exemption Matches`, `Closing Soon`, `Total Opportunity Value`), clean filter bar, tender cards with `S1–S7` badges and `0–100` readiness scores.
4. **Slide-Over Detail Drawer (4 Tabs):** `Summary & BOQ`, `Why You Can Participate`, `Bid Doc Prep` (preview + copy/download), `Updates` (corrigendum timeline).
5. **10 Realistic Indian IT / Cybersecurity / CCTV / SI Mock Tenders** explicitly engineered to exercise **all S1–S7 classes and real-world edge cases**:
   - **S1** (Fully eligible or unlocked as profile scales, e.g., NICSI/State IT hardware & network supply)
   - **S2** (Experience exempt: State Police Cyber Forensics / Endpoint Security with turnover met or small threshold, prior WO waived)
   - **S3** (Turnover exempt: Smart City / PSU Network AMC where bidder has WO/OEM but < required turnover)
   - **S4** (Combined relaxations: GeM DPIIT Zero-Experience & Zero-Turnover IT/CCTV/Cloud Migration tender with EMD waiver)
   - **S5** (Eligible with OEM support: NICSI / PSU Next-Gen Firewall & SD-WAN requiring OEM MAF + OEM turnover backing)
   - **S6** (Edge case: Conflicting PQ & exemption clauses — GeM header says Startup/MSE Exempt = Yes, ATC Page 19 requires "minimum 3 Govt SOC projects without exception")
   - **S6** (Edge case: Ambiguous certification timing — ISO 27001 / local office required, unclear if pre-bid or post-award)
   - **S7** (Edge case: OEM-only eligibility — Direct OEM participation mandatory for Core Banking/Data Center appliance)
   - **S7** (Edge case: MSME-only valid, Startup-invalid — Tender grants relaxation *only* to Udyam MSEs under specific NIC code, excluding non-MSE DPIIT Startups; plus another S7 critical national security / CERT-In empanelment tender overriding DoE relaxation).

### 5.2 Out of Scope for Phase 1
- External portal scraping (GeM/CPPP live crawlers)
- External LLM API calls or database persistence (all evaluation runs deterministically in client-side TypeScript using realistic structured tender clauses and `localStorage`).
