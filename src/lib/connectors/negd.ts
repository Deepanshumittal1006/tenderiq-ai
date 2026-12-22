import * as cheerio from "cheerio";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { fetchPortalHtml, resolveUrl } from "@/lib/connectors/http";
import {
  ConnectorResult,
  NormalizedLiveTender,
  PortalConnector,
} from "@/lib/connectors/types";
import { OfficialDocument, OfficialDocumentType } from "@/types/tender";

const NEGD_URL = "https://negd.gov.in/tender-notice/";

function classifyDocType(label: string): OfficialDocumentType {
  const l = label.toLowerCase();
  if (/corrigend|addend|extend/.test(l)) return "Corrigendum";
  if (/pre-?bid|minutes/.test(l)) return "Pre-Bid Minutes";
  if (/boq/.test(l)) return "BOQ";
  if (/nit/.test(l)) return "NIT";
  return "RFP";
}

function extractRefNumber(text: string): string | null {
  const match = text.match(
    /\b(NeGD\/[A-Z0-9/._-]+|DIC\/[A-Z0-9/._-]+|GEM\/\d{4}\/[A-Z]\/\d+)\b/i
  );
  return match ? match[1].trim() : null;
}

export function parseNegdHtml(html: string): NormalizedLiveTender[] {
  const $ = cheerio.load(html);
  const tenders: NormalizedLiveTender[] = [];
  const seen = new Set<string>();

  // NeGD uses WordPress/Elementor tables, file blocks, accordions, or direct PDF links
  const containers = $(
    ".entry-content table tbody tr, .entry-content table tr, .wp-block-table tr, main table tbody tr, main table tr, .wp-block-file, .views-row, .accordion-item, .tender-list li, article, .tender-row, .elementor-widget-container a[href$='.pdf'], ul li a[href*='tender']"
  ).toArray();

  for (const el of containers) {
    const isAnchor = el.tagName?.toLowerCase() === "a";
    const text = (
      isAnchor
        ? `${$(el).text()} ${$(el).closest("li, tr, div").text()}`
        : $(el).text()
    )
      .replace(/\s+/g, " ")
      .trim();
    if (
      !text ||
      text.length < 15 ||
      /^s\.?\s*no|^sl\.?\s*no|^title/i.test(text) ||
      /no tenders?\s+found/i.test(text)
    ) {
      continue;
    }

    const docs: OfficialDocument[] = [];
    let bestTitle = "";

    const anchors = isAnchor ? [el] : $(el).find("a").toArray();
    for (const a of anchors) {
      const href = $(a).attr("href");
      const url = resolveUrl(NEGD_URL, href);
      const linkText = $(a).text().replace(/\s+/g, " ").trim();
      if (!url) continue;

      if (
        /\.pdf(\?|$)/i.test(url) ||
        /wp-content\/uploads|tender|corrigend|download/i.test(url)
      ) {
        const fileName =
          url.split("/").pop()?.split("?")[0] || "NeGD_Tender.pdf";
        docs.push({
          id: `negd-doc-${docs.length + 1}-${fileName.slice(0, 14)}`,
          title: linkText || "NeGD Tender Notice PDF",
          type: classifyDocType(linkText + " " + fileName),
          fileName: fileName.toLowerCase().endsWith(".pdf")
            ? fileName
            : `${fileName}.pdf`,
          fileSize: "Portal PDF",
          publishedDate: null,
          sourcePortalUrl: NEGD_URL,
          downloadUrl: url,
        });
      }

      if (
        linkText.length > bestTitle.length &&
        !/^(download|view|pdf|click\s*here|read\s*more)$/i.test(linkText)
      ) {
        bestTitle = linkText;
      }
    }

    if (!bestTitle && !isAnchor) {
      const cells = $(el).find("td");
      if (cells.length > 0) {
        for (const td of cells.toArray()) {
          const cText = $(td).text().replace(/\s+/g, " ").trim();
          if (cText.length > bestTitle.length && cText.length > 15) {
            bestTitle = cText;
          }
        }
      } else {
        bestTitle = $(el).find("h2, h3, h4, strong").first().text().trim() || text.slice(0, 140);
      }
    }

    if (!bestTitle || bestTitle.length < 12) continue;
    const norm = bestTitle.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);

    const dates: string[] = [];
    const dateMatches = text.match(
      /\b(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}|[A-Za-z]{3,9}\s+\d{1,2},?\s+20\d{2})\b/g
    );
    for (const dm of dateMatches ?? []) {
      const iso = parseIndianPortalDate(dm);
      if (iso) dates.push(iso);
    }

    const publishedDate = dates[0] ?? null;
    const submissionDeadline = dates.length >= 2 ? dates[dates.length - 1] : null;
    docs.forEach((d) => {
      if (!d.publishedDate && publishedDate) d.publishedDate = publishedDate;
    });

    tenders.push({
      portal: "NeGD",
      referenceNumber: extractRefNumber(text),
      title: bestTitle,
      department: "National e-Governance Division (NeGD), MeitY",
      location: "New Delhi",
      state: "Delhi",
      publishedDate,
      submissionDeadline,
      estimatedValueLakhs: null,
      emdAmountLakhs: null,
      sourceUrl: NEGD_URL,
      officialDocuments: docs,
    });
  }

  return tenders.slice(0, 25);
}

export const negdConnector: PortalConnector = {
  id: "negd",
  portal: "NeGD",
  name: "NeGD (Digital India / MeitY)",
  sourceUrl: NEGD_URL,
  async fetchTenders(timeoutMs = 15000): Promise<ConnectorResult> {
    const syncedAt = new Date().toISOString();
    const res = await fetchPortalHtml(NEGD_URL, timeoutMs);

    if (!res.ok) {
      return {
        connectorId: this.id,
        portal: this.portal,
        name: this.name,
        sourceUrl: this.sourceUrl,
        status: res.captchaOrBotBlocked ? "captcha_protected" : "error",
        tenders: [],
        message: res.captchaOrBotBlocked
          ? "CAPTCHA / Bot-Protected (Manual Upload or Feed API Supported)"
          : res.errorMessage || "Unable to reach NeGD tender notices.",
        syncedAt,
      };
    }

    const tenders = parseNegdHtml(res.html);
    return {
      connectorId: this.id,
      portal: this.portal,
      name: this.name,
      sourceUrl: this.sourceUrl,
      status: "synced",
      tenders,
      message:
        tenders.length > 0
          ? `Fetched ${tenders.length} live Digital India tender notice(s) from NeGD.`
          : "Connected to NeGD; 0 structured tender rows matched (empty page or markup change).",
      syncedAt,
    };
  },
};
