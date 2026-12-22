import * as cheerio from "cheerio";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { fetchPortalHtml, resolveUrl } from "@/lib/connectors/http";
import {
  ConnectorResult,
  NormalizedLiveTender,
  PortalConnector,
} from "@/lib/connectors/types";
import { OfficialDocument, OfficialDocumentType } from "@/types/tender";

const NIELIT_URL = "https://www.nielit.gov.in/tenders";

function classifyDocType(label: string): OfficialDocumentType {
  const l = label.toLowerCase();
  if (/corrigend|addend|extend|extension/.test(l)) return "Corrigendum";
  if (/pre-?bid|minutes/.test(l)) return "Pre-Bid Minutes";
  if (/boq/.test(l)) return "BOQ";
  if (/nit/.test(l)) return "NIT";
  return "RFP";
}

function extractRefNumber(text: string): string | null {
  const match = text.match(
    /\b(NIELIT\/[A-Z0-9/._-]+|GEM\/\d{4}\/[A-Z]\/\d+)\b/i
  );
  return match ? match[1].trim() : null;
}

export function parseNielitHtml(html: string): NormalizedLiveTender[] {
  const $ = cheerio.load(html);
  const tenders: NormalizedLiveTender[] = [];
  const seen = new Set<string>();

  const rows = $(
    "table tbody tr, table tr, .views-table tbody tr, .view-content .views-row, .tender-list li, ul li a[href*='tender'], main a[href$='.pdf']"
  ).toArray();

  for (const el of rows) {
    const isAnchor = el.tagName?.toLowerCase() === "a";
    const container = isAnchor ? $(el).closest("li, tr, div") : $(el);
    const text = (isAnchor ? $(el).text() + " " + container.text() : $(el).text())
      .replace(/\s+/g, " ")
      .trim();

    if (
      !text ||
      text.length < 15 ||
      /^sr\.?\s*no|^s\.?\s*no|^sl\.?\s*no|^title/i.test(text) ||
      /no\s+(?:active\s+)?tenders?\s+found/i.test(text)
    ) {
      continue;
    }

    const anchors = isAnchor ? [el] : $(el).find("a").toArray();
    const docs: OfficialDocument[] = [];
    let bestTitle = "";

    for (const a of anchors) {
      const href = $(a).attr("href");
      const url = resolveUrl(NIELIT_URL, href);
      const linkText = $(a).text().replace(/\s+/g, " ").trim();
      if (!url) continue;

      if (
        /\.pdf(\?|$)/i.test(url) ||
        /sites\/default\/files|tender|corrigend|download/i.test(url)
      ) {
        const fileName =
          url.split("/").pop()?.split("?")[0] || "NIELIT_Tender.pdf";
        docs.push({
          id: `nielit-doc-${docs.length + 1}-${fileName.slice(0, 14)}`,
          title: linkText || "NIELIT Tender Notice",
          type: classifyDocType(`${linkText} ${fileName}`),
          fileName: fileName.toLowerCase().endsWith(".pdf")
            ? fileName
            : `${fileName}.pdf`,
          fileSize: "Portal PDF",
          publishedDate: null,
          sourcePortalUrl: NIELIT_URL,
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
      for (const td of $(el).find("td, .views-field").toArray()) {
        const cText = $(td).text().replace(/\s+/g, " ").trim();
        if (cText.length > bestTitle.length && cText.length > 15) {
          bestTitle = cText;
        }
      }
    }

    if (!bestTitle || bestTitle.length < 12) continue;
    const norm = bestTitle.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);

    const dates: string[] = [];
    const dateMatches = text.match(
      /\b(?:\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2})\b/g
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
      portal: "NIELIT",
      referenceNumber: extractRefNumber(text),
      title: bestTitle,
      department: "National Institute of Electronics & IT (NIELIT), MeitY",
      location: "New Delhi / Pan-India Centres",
      state: "Delhi",
      publishedDate,
      submissionDeadline,
      estimatedValueLakhs: null,
      emdAmountLakhs: null,
      sourceUrl: NIELIT_URL,
      officialDocuments: docs,
    });
  }

  return tenders.slice(0, 25);
}

export const nielitConnector: PortalConnector = {
  id: "nielit",
  portal: "NIELIT",
  name: "NIELIT Tenders",
  sourceUrl: NIELIT_URL,
  async fetchTenders(timeoutMs = 15000): Promise<ConnectorResult> {
    const syncedAt = new Date().toISOString();
    const res = await fetchPortalHtml(NIELIT_URL, timeoutMs);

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
          : res.errorMessage || "Unable to reach NIELIT tenders portal.",
        syncedAt,
      };
    }

    const tenders = parseNielitHtml(res.html);
    return {
      connectorId: this.id,
      portal: this.portal,
      name: this.name,
      sourceUrl: this.sourceUrl,
      status: "synced",
      tenders,
      message:
        tenders.length > 0
          ? `Fetched ${tenders.length} live tender(s) from NIELIT.`
          : "Connected to NIELIT; 0 structured tender rows matched (empty page or markup change).",
      syncedAt,
    };
  },
};
