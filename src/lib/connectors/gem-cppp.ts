import * as cheerio from "cheerio";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { fetchPortalHtml } from "@/lib/connectors/http";
import {
  ConnectorResult,
  NormalizedLiveTender,
  PortalConnector,
} from "@/lib/connectors/types";

const GEM_BIDS_URL = "https://bidplus.gem.gov.in/all-bids";
const CPPP_URL = "https://eprocure.gov.in/eprocure/app";

const CAPTCHA_MESSAGE =
  "CAPTCHA / Bot-Protected (Manual Upload or Feed API Supported)";

export const gemConnector: PortalConnector = {
  id: "gem",
  portal: "GeM",
  name: "GeM Public Bids",
  sourceUrl: GEM_BIDS_URL,
  async fetchTenders(timeoutMs = 15000): Promise<ConnectorResult> {
    const syncedAt = new Date().toISOString();
    const res = await fetchPortalHtml(GEM_BIDS_URL, timeoutMs);

    if (!res.ok || res.captchaOrBotBlocked) {
      return {
        connectorId: this.id,
        portal: this.portal,
        name: this.name,
        sourceUrl: this.sourceUrl,
        status: "captcha_protected",
        tenders: [],
        message: CAPTCHA_MESSAGE,
        syncedAt,
      };
    }

    // GeM BidPlus renders bids dynamically via CSRF/AJAX endpoints protected by session WAF
    const $ = cheerio.load(res.html);
    const tenders: NormalizedLiveTender[] = [];
    $(".card, .bid-row").each((_, el) => {
      const title = $(el).find(".block_header, h4, .bid_title").text().trim();
      if (title.length > 15) {
        tenders.push({
          portal: "GeM",
          referenceNumber: null,
          title,
          department: "Government e-Marketplace Buyer",
          location: "India",
          state: "India",
          publishedDate: null,
          submissionDeadline: null,
          estimatedValueLakhs: null,
          emdAmountLakhs: null,
          sourceUrl: GEM_BIDS_URL,
          officialDocuments: [],
        });
      }
    });

    if (tenders.length === 0) {
      return {
        connectorId: this.id,
        portal: this.portal,
        name: this.name,
        sourceUrl: this.sourceUrl,
        status: "captcha_protected",
        tenders: [],
        message: CAPTCHA_MESSAGE,
        syncedAt,
      };
    }

    return {
      connectorId: this.id,
      portal: this.portal,
      name: this.name,
      sourceUrl: this.sourceUrl,
      status: "synced",
      tenders: tenders.slice(0, 20),
      message: `Fetched ${tenders.length} live bid(s) from GeM.`,
      syncedAt,
    };
  },
};

export const cpppConnector: PortalConnector = {
  id: "cppp",
  portal: "CPPP",
  name: "CPPP / eTenders NIC",
  sourceUrl: CPPP_URL,
  async fetchTenders(timeoutMs = 15000): Promise<ConnectorResult> {
    const syncedAt = new Date().toISOString();
    const res = await fetchPortalHtml(CPPP_URL, timeoutMs);

    if (!res.ok || res.captchaOrBotBlocked) {
      return {
        connectorId: this.id,
        portal: this.portal,
        name: this.name,
        sourceUrl: this.sourceUrl,
        status: "captcha_protected",
        tenders: [],
        message: CAPTCHA_MESSAGE,
        syncedAt,
      };
    }

    const $ = cheerio.load(res.html);
    const tenders: NormalizedLiveTender[] = [];
    $("#table tbody tr, .list_table tr").each((_, row) => {
      const cells = $(row).find("td");
      if (cells.length < 3) return;
      const title = $(cells[0]).text().replace(/\s+/g, " ").trim();
      const org = $(cells[cells.length - 1]).text().replace(/\s+/g, " ").trim();
      const deadline = parseIndianPortalDate($(row).text());
      if (title.length > 15 && !/tender title/i.test(title)) {
        tenders.push({
          portal: "CPPP",
          referenceNumber: null,
          title,
          department: org || "Central Govt Ministry / PSU",
          location: "India",
          state: "India",
          publishedDate: null,
          submissionDeadline: deadline,
          estimatedValueLakhs: null,
          emdAmountLakhs: null,
          sourceUrl: CPPP_URL,
          officialDocuments: [],
        });
      }
    });

    if (tenders.length === 0) {
      return {
        connectorId: this.id,
        portal: this.portal,
        name: this.name,
        sourceUrl: this.sourceUrl,
        status: "captcha_protected",
        tenders: [],
        message: CAPTCHA_MESSAGE,
        syncedAt,
      };
    }

    return {
      connectorId: this.id,
      portal: this.portal,
      name: this.name,
      sourceUrl: this.sourceUrl,
      status: "synced",
      tenders: tenders.slice(0, 20),
      message: `Fetched ${tenders.length} live tender(s) from CPPP.`,
      syncedAt,
    };
  },
};
