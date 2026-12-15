export type WorkspaceEdition = "bidder" | "oem";

export type OemCategory =
  | "Cybersecurity/NGFW"
  | "CCTV & Surveillance"
  | "Networking Switches"
  | "Servers & Storage"
  | "IT Infra & Endpoints"
  | "Cloud/SIEM";

export type OemCertification =
  | "STQC"
  | "ISO 9001"
  | "ISO 27001"
  | "TEC/MTCTE";

export interface OemProduct {
  id: string;
  modelName: string;
  category: OemCategory;
  keySpecs: string[];
  miiLocalContentPct: number;
  warrantyYears: number;
  source?: "preset" | "website" | "datasheet";
}

export interface OemProfile {
  id: string;
  legalName: string;
  websiteUrl: string;
  headquarters: string;
  miiClass: "Class-I" | "Class-II" | "Non-Local";
  certifications: OemCertification[];
  products: OemProduct[];
}

export type MafStatus = "Requested" | "Approved" | "MAF Issued" | "Bid Won";

export interface MafRequest {
  id: string;
  partnerSiName: string;
  tenderId: string;
  tenderNumber: string;
  tenderTitle: string;
  department: string;
  productsCovered: string[];
  status: MafStatus;
  updatedDate: string; // YYYY-MM-DD
  notes?: string;
}

export type OemMatchTier = "Strong Match" | "Partial Match" | "Low Match";

export interface OemMatchResult {
  tenderId: string;
  matchScore: number; // 0-100
  matchTier: OemMatchTier;
  matchedProducts: OemProduct[];
  matchedBoqItems: string[];
  certificationGaps: string[];
  mafRequired: boolean;
  summaryReason: string;
}
