import { becilConnector } from "@/lib/connectors/becil";
import { cdacConnector } from "@/lib/connectors/cdac";
import { dicConnector } from "@/lib/connectors/dic";
import { cpppConnector, gemConnector } from "@/lib/connectors/gem-cppp";
import { meityConnector } from "@/lib/connectors/meity";
import { negdConnector } from "@/lib/connectors/negd";
import { nicsiConnector } from "@/lib/connectors/nicsi";
import { nielitConnector } from "@/lib/connectors/nielit";
import { stpiConnector } from "@/lib/connectors/stpi";
import { PortalConnector } from "@/lib/connectors/types";
import { PortalConnectorId, PortalSyncLog } from "@/types/tender";

export const PORTAL_CONNECTORS: Record<PortalConnectorId, PortalConnector> = {
  becil: becilConnector,
  negd: negdConnector,
  stpi: stpiConnector,
  nicsi: nicsiConnector,
  meity: meityConnector,
  nielit: nielitConnector,
  dic: dicConnector,
  cdac: cdacConnector,
  gem: gemConnector,
  cppp: cpppConnector,
};

export const ALL_CONNECTORS: PortalConnector[] = [
  becilConnector,
  negdConnector,
  stpiConnector,
  nicsiConnector,
  meityConnector,
  nielitConnector,
  dicConnector,
  cdacConnector,
  gemConnector,
  cpppConnector,
];

export function buildDefaultSyncLogs(): PortalSyncLog[] {
  return ALL_CONNECTORS.map((c) => ({
    connectorId: c.id,
    portal: c.portal,
    name: c.name,
    sourceUrl: c.sourceUrl,
    status: "idle",
    lastSyncedAt: null,
    fetchedCount: 0,
    newCount: 0,
    updatedCount: 0,
    message: "Not synced yet. Click Sync Now or run npm run sync:live.",
  }));
}
