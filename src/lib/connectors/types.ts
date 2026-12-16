import {
  OfficialDocument,
  PortalConnectorId,
  PortalName,
  PortalSyncStatus,
} from "@/types/tender";

export interface NormalizedLiveTender {
  portal: PortalName;
  referenceNumber: string | null;
  title: string;
  department: string;
  location: string;
  state: string;
  publishedDate: string | null;
  submissionDeadline: string | null;
  estimatedValueLakhs: number | null;
  emdAmountLakhs: number | null;
  sourceUrl: string;
  officialDocuments: OfficialDocument[];
  corrigendumTexts?: string[];
}

export interface ConnectorResult {
  connectorId: PortalConnectorId;
  portal: PortalName;
  name: string;
  sourceUrl: string;
  status: PortalSyncStatus;
  tenders: NormalizedLiveTender[];
  message: string;
  syncedAt: string;
}

export interface PortalConnector {
  id: PortalConnectorId;
  portal: PortalName;
  name: string;
  sourceUrl: string;
  fetchTenders(timeoutMs?: number): Promise<ConnectorResult>;
}
