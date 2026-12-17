import * as cheerio from "cheerio";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { fetchPortalHtml, resolveUrl } from "@/lib/connectors/http";
import {
  ConnectorResult,
  NormalizedLiveTender,
  PortalConnector,
} from "@/lib/connectors/types";
import { OfficialDocument } from "@/types/tender";

const GEM_BIDS_URL = "https://bidplus.gem.gov.in/all-bids";
const CPPP_URL = "https://eprocure.gov.in/eprocure/app";
const CPPP_LATEST_ACTIVE_URL =
  "https://eprocure.gov.in/eprocure/app?page=FrontEndLatestActiveTenders&service=page";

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

export function parseCpppHtml(
  html: string,
  baseUrl = CPPP_LATEST_ACTIVE_URL
): NormalizedLiveTender[] {
  const $ = cheerio.load(html);
  const tenders: NormalizedLiveTender[] = [];
  const seen = new Set<string>();

  $("#table tbody tr, .list_table tr, table.list_table tbody tr").each(
    (_, row) => {
      const cells = $(row).find("td");
      if (cells.length < 3) return;
      const rowText = $(row).text().replace(/\s+/g, " ").trim();
      if (!rowText || /tender title/i.test(rowText)) return;

      let title = "";
      const docs: OfficialDocument[] = [];
      $(row)
        .find("a")
        .each((__, anchor) => {
          const linkText = $(anchor).text().replace(/\s+/g, " ").trim();
          const href = $(anchor).attr("href");
          const url = resolveUrl(baseUrl, href);
          if (
            linkText.length > title.length &&
            !/^view|download|click/i.test(linkText)
          ) {
            title = linkText;
          }
          if (
            url &&
            (/\.pdf(\?|$)/i.test(url) ||
              /FrontEndTenderDetails|download/i.test(url))
          ) {
            docs.push({
              id: `cppp-doc-${docs.length + 1}`,
              title: linkText || "CPPP Tender Notice",
              type: "NIT",
              fileName: "CPPP_Tender_Notice.pdf",
              fileSize: "Portal Link",
              publishedDate: null,
              sourcePortalUrl: baseUrl,
              downloadUrl: url,
            });
          }
        });

      if (!title) {
        title = $(cells[0]).text().replace(/\s+/g, " ").trim();
      }
      if (title.length <= 15) return;

      const norm = title.toLowerCase();
      if (seen.has(norm)) return;
      seen.add(norm);

      const refMatch = rowText.match(
        /\b(20\d{2}_[A-Z0-9_]+_\d+|[A-Z0-9/-]+\/20\d{2}[A-Z0-9/-]*)\b/i
      );
      const dates: string[] = [];
      const dateMatches = rowText.match(
        /\b(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}-[A-Za-z]{3}-20\d{2})\b/g
      );
      for (const dm of dateMatches ?? []) {
        const iso = parseIndianPortalDate(dm);
        if (iso) dates.push(iso);
      }

      const publishedDate = dates[0] ?? null;
      const submissionDeadline =
        dates.length >= 2 ? dates[dates.length - 1] : dates[0] ?? null;
      const org = $(cells[cells.length - 1])
        .text()
        .replace(/\s+/g, " ")
        .trim();

      tenders.push({
        portal: "CPPP",
        referenceNumber: refMatch ? refMatch[1] : null,
        title,
        department: org || "Central Govt Ministry / PSU",
        location: "India",
        state: "India",
        publishedDate,
        submissionDeadline,
        estimatedValueLakhs: null,
        emdAmountLakhs: null,
        sourceUrl: docs[0]?.downloadUrl ?? baseUrl,
        officialDocuments: docs,
      });
    }
  );

  return tenders.slice(0, 25);
}

export const cpppConnector: PortalConnector = {
  id: "cppp",
  portal: "CPPP",
  name: "CPPP / eTenders NIC",
  sourceUrl: CPPP_URL,
  async fetchTenders(timeoutMs = 15000): Promise<ConnectorResult> {
    const syncedAt = new Date().toISOString();
    let res = await fetchPortalHtml(CPPP_LATEST_ACTIVE_URL, timeoutMs);
    let usedUrl = CPPP_LATEST_ACTIVE_URL;

    if (!res.ok || res.captchaOrBotBlocked) {
      res = await fetchPortalHtml(CPPP_URL, timeoutMs);
      usedUrl = CPPP_URL;
    }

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

    const tenders = parseCpppHtml(res.html, usedUrl);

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
      tenders,
      message: `Fetched ${tenders.length} live tender(s) from CPPP.`,
      syncedAt,
    };
  },
};
