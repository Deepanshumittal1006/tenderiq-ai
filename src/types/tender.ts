export type PortalName =
  | "GeM"
  | "CPPP"
  | "State eProcure"
  | "NICSI"
  | "STPI"
  | "BECIL"
  | "NeGD"
  | "MeitY"
  | "NIELIT"
  | "DIC"
  | "C-DAC";

export type PortalConnectorId =
  | "becil"
  | "negd"
  | "stpi"
  | "nicsi"
  | "meity"
  | "nielit"
  | "dic"
  | "cdac"
  | "gem"
  | "cppp";

export type PortalSyncStatus =
  | "synced"
  | "captcha_protected"
  | "error"
  | "idle";

export interface PortalSyncLog {
  connectorId: PortalConnectorId;
  portal: PortalName;
  name: string;
  sourceUrl: string;
  status: PortalSyncStatus;
  lastSyncedAt: string | null;
  fetchedCount: number;
  newCount: number;
  updatedCount: number;
  message: string;
}

export type TenderDomain =
  | "Cybersecurity & SOC"
  | "Network & Firewall"
  | "CCTV & Surveillance"
  | "Cloud & Data Center"
  | "IT Infra & SI"
  | "e-Governance & Software";

export type ClassificationCode = "S1" | "S2" | "S3" | "S4" | "S5" | "S6" | "S7";

export type MSMECategory = "Micro" | "Small" | "Medium" | "None";

export type MIIClass = "Class-I" | "Class-II" | "Non-Local";

export type CertificationName =
  | "ISO 9001"
  | "ISO 27001"
  | "ISO 20000"
  | "CMMI Level 3"
  | "CMMI Level 5"
  | "CERT-In Empanelled"
  | "STQC Certified";

export interface WorkOrder {
  id: string;
  title: string;
  client: string;
  valueLakhs: number;
  domain: TenderDomain;
  completionYear: number;
}

export interface CompanyProfile {
  id: string;
  companyName: string;
  entityType: "Pvt Ltd" | "LLP" | "Partnership" | "Proprietorship";
  incorporationDate: string; // YYYY-MM-DD
  dpiitRegistered: boolean;
  dpiitNumber: string;
  dpiitSector: string;
  udyamRegistered: boolean;
  udyamNumber: string;
  msmeCategory: MSMECategory;
  udyamNicMatch: boolean; // Whether NIC code matches IT/Electronics/Security manufacturing or services
  miiClass: MIIClass;
  turnoverFy2324Lakhs: number;
  turnoverFy2425Lakhs: number;
  turnoverFy2526Lakhs: number;
  positiveNetWorth: boolean;
  bankSolvencyLakhs: number;
  certifications: CertificationName[];
  oemPartnerships: string[];
  isOemManufacturer: boolean;
  workOrders: WorkOrder[];
  founderExperienceYears: number;
  founderCredentials: string;
  statePresence: string[];
  // Optional Indian Govt PQ fields (backward-compatible)
  totalEmployees?: number;
  certifiedEngineers?: number;
  gemRegistered?: boolean;
  cpppRegistered?: boolean;
  epfoEsicRegistered?: boolean;
  nsicRegistered?: boolean;
  nonBlacklisted?: boolean;
  netWorthLakhs?: number;
  profitableYearsCount?: 0 | 1 | 2 | 3;
  preferredDomains?: string[];
}

export interface BOQItem {
  id: string;
  itemName: string;
  category: "Hardware" | "Software" | "Services" | "AMC";
  qty: number;
  unit: string;
  specSummary: string;
  preferredOem?: string;
}

export interface RFPClause {
  id: string;
  parameterId: ParameterId;
  clauseRef: string;
  pageNumber: number;
  policyRef: string;
  excerpt: string;
  notes?: string;
}

export interface CorrigendumUpdate {
  id: string;
  date: string; // YYYY-MM-DD
  corrigendumNo: string;
  type: "Date Extension" | "PQ Clarification" | "BOQ Amendment" | "Exemption Confirmed";
  summary: string;
  impactOnStartup: "Positive" | "Neutral" | "Restrictive";
}

export interface TenderRequirements {
  minAvgTurnoverLakhs: number;
  minSimilarWorkCount: number;
  minSingleWorkValueLakhs: number;
  emdAmountLakhs: number | null;
  pbgPercent: number;
  bidValidityDays: number;
  /** Header / GeM metadata flags */
  portalHeaderStartupExempt: boolean;
  portalHeaderMseExempt: boolean;
  /** Actual operative clause checks (can contradict portalHeader!) */
  turnoverWaiverAllowed: boolean;
  experienceWaiverAllowed: boolean;
  emdWaiverAllowed: boolean;
  mseOnlyExemption: boolean; // True if relaxation restricted to Udyam MSEs only (excludes non-MSE DPIIT Startups)
  requiresUdyamNicMatch: boolean;
  oemOnlyTender: boolean; // True if only direct OEM can bid (S7 for SIs/Startups)
  oemMafSupported: boolean; // True if OEM MAF + OEM credentials bridge gaps (S5)
  acceptedOems: string[];
  mandatoryCerts: CertificationName[];
  certWaivableForStartup: boolean;
  requiresCertInEmpanelment: boolean;
  conflictingClauseDetected: boolean;
  conflictExplanation?: string;
  ambiguousClarificationNeeded: boolean;
  clarificationExplanation?: string;
  requiresClassILocalContent: boolean;
  minNetWorthLakhs: number;
  requiredStateOffice?: string;
  officePostAwardAllowed: boolean;
  preBidOpen: boolean;
}

export type OfficialDocumentType =
  | "NIT"
  | "RFP"
  | "BOQ"
  | "ATC"
  | "Corrigendum"
  | "Pre-Bid Minutes";

export interface OfficialDocument {
  id: string;
  title: string;
  type: OfficialDocumentType;
  fileName: string;
  fileSize: string;
  publishedDate: string | null; // YYYY-MM-DD
  sourcePortalUrl: string;
  downloadUrl?: string; // Direct govt PDF/document URL for live synced tenders
  blobKey?: string; // IndexedDB key for user-uploaded PDFs
}

export interface BidSynopsisPdfFields {
  scopeOfWorkBrief?: string | null;
  tenderType?: string;
  tenderIssuingAuthority?: string;
  region?: string;
  organisationName?: string;
  bidOpeningDate?: string;
  itemCategory?: string;
  emdInFavour?: string;
  emdValidity?: string;
  evaluationMethod?: string;
  eTenderFeeWithTax?: string;
  paymentModeOfEmd?: string;
  bankGuarantee?: string;
  consortium?: string;
  preBidMeetingDateTime?: string;
  corrigendumDate?: string;
  lastDateOfTechnicalQuery?: string;
  contactDetails?: string;
  tenderSubmissionMode?: string;
  emdExemption?: string;
  pbgDetails?: string;
  jvAllowedOrNot?: string;
  eligibilityTechnical?: string;
  eligibilityFinancial?: string;
  deliveryTimelines?: string;
  paymentTerms?: string;
  qcbs?: string;
  msePreference?: string;
  reservedForMii?: string;
  miiPreference?: string;
  msmeMseExemption?: string;
  arbitrationClause?: string;
  terminationClause?: string;
  manpowerOm?: string;
  reverseAuction?: string;
  localContentPercent?: string;
  warranty?: string;
  sla?: string;
  defectLiabilityPeriod?: string;
  liquidatedDamagesClause?: string;
  priceVariation?: string;
  penaltyClause?: string;
  hurdles?: string;
  permissionsRequired?: string;
  itemDetails?: string;
  remarksSuggestions?: string;
  downloadedFrom?: string;
}

export interface BidSynopsisRow {
  sNo: number;
  key: string;
  label: string;
  detail: string;
}

export interface BidSynopsisOverrides {
  remarks?: string;
  winningPercent?: number;
}

export interface CustomTemplate {
  id: string;
  name: string;
  uploadedAt: string;
  fields: string[];
}

export interface CustomTemplateAnswer {
  field: string;
  answer: string;
}

export type TenderUpdateWatchStatus =
  | "linked_live"
  | "checked_no_change"
  | "update_found"
  | "captcha_protected"
  | "unreachable";

export interface Tender {
  id: string;
  tenderNumber: string;
  portal: PortalName;
  domain: TenderDomain;
  title: string;
  briefSynopsis: string;
  scopeOfWorkBrief: string | null;
  department: string;
  location: string;
  state: string;
  estimatedValueLakhs: number | null;
  publishedDate: string | null; // YYYY-MM-DD
  preBidDate: string | null; // YYYY-MM-DD
  deadlineDate: string | null; // YYYY-MM-DD
  aiSummary: string;
  requirements: TenderRequirements;
  boq: BOQItem[];
  clauses: RFPClause[];
  updates: CorrigendumUpdate[];
  officialDocuments: OfficialDocument[];
  synopsisFields?: BidSynopsisPdfFields;
  isUserAnalyzed?: boolean;
  isLiveSynced?: boolean;
  aiDeepAnalyzed?: boolean;
  sourceUrl?: string | null;
  linkedLiveTenderId?: string | null;
  lastUpdateCheckAt?: string | null;
  lastUpdateStatus?: TenderUpdateWatchStatus | null;
  syncedAt?: string;
  dedupKey?: string;
  complianceChecklist: {
    clauseRef: string;
    requirement: string;
    documentRequired: string;
  }[];
}

export type ParameterId =
  | "P1"
  | "P2"
  | "P3"
  | "P4"
  | "P5"
  | "P6"
  | "P7"
  | "P8"
  | "P9"
  | "P10"
  | "P11"
  | "P12";

export type ParameterStatus = "PASS" | "EXEMPT" | "CONDITIONAL" | "FAIL";

export interface ParameterEvaluation {
  id: ParameterId;
  name: string;
  status: ParameterStatus;
  summary: string;
  clauseRef?: string;
  pageNumber?: number;
  policyRef?: string;
  excerpt?: string;
}

export interface ScoreBreakdown {
  commercialPq: number; // max 30
  technicalCert: number; // max 25
  oemBoq: number; // max 20
  emdCompliance: number; // max 15
  timelineRiskAdjustment: number; // -25 to +10
}

export type GapSeverity = "hard_blocker" | "fixable_gap" | "needs_verification";

export type PursuitStatus =
  | "Eligible"
  | "Fixable with Action"
  | "Partner / JV Needed"
  | "Hard Blocker — Skip";

export interface EligibilityGap {
  id: string;
  parameterId: ParameterId;
  parameter: string;
  severity: GapSeverity;
  requiredValue: string;
  companyValue: string;
  gapSummary: string;
  evidence: string;
  remediation: string;
}

export interface EligibilityResult {
  tenderId: string;
  classification: ClassificationCode;
  classificationLabel: string;
  readinessScore: number; // 0-100
  scoreBreakdown: ScoreBreakdown;
  eligibleToBid: boolean;
  headlineVerdict: string;
  exemptionTags: string[];
  parameters: ParameterEvaluation[];
  evidenceClauses: (RFPClause & { status: ParameterStatus; parameterName: string })[];
  complianceGaps: string[];
  recommendedActions: string[];
  eligibilityGaps: EligibilityGap[];
  topGapLine: string;
  pursuitStatus: PursuitStatus;
}

export interface GrowthScenario {
  id: "A" | "B" | "C" | "D";
  label: string;
  subtitle: string;
  turnoverLakhs: number;
  workOrderValueLakhs: number;
  workOrderCount: number;
}

export type AlertFrequency = "daily" | "immediate";

export interface AlertPreferences {
  emailAlertsEnabled: boolean;
  alertEmail: string;
  frequency: AlertFrequency;
  includeCorrigenda: boolean;
  minMatchOnly: boolean;
  lastAlertSentAt: string | null;
}

export type BidPipelineStatus =
  | "new"
  | "shortlisted"
  | "waiting_oem"
  | "go"
  | "submitted"
  | "won"
  | "lost"
  | "skipped";

export interface BidPipelineEntry {
  status: BidPipelineStatus;
  owner: string;
  note: string;
  updatedAt: string;
}

export type VaultDocumentStatus =
  | "missing"
  | "ready"
  | "expiring_soon"
  | "expired";

export type VaultDocumentCategory =
  | "Registration"
  | "Financial"
  | "Certification"
  | "Experience"
  | "Declaration";

export interface VaultDocumentItem {
  id: string;
  name: string;
  category: VaultDocumentCategory;
  docNumber: string;
  issueDate: string;
  expiryDate: string;
  hasFile: boolean;
  note: string;
  updatedAt: string;
}
