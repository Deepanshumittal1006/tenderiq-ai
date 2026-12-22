import * as cheerio from "cheerio";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { fetchPortalHtml, resolveUrl } from "@/lib/connectors/http";
import {
  ConnectorResult,
  NormalizedLiveTender,
  PortalConnector,
} from "@/lib/connectors/types";
import { OfficialDocument, OfficialDocumentType } from "@/types/tender";

const CDAC_URL = "https://www.cdac.in/index.aspx?id=tenders";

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
    /\b(C-?DAC\/[A-Z0-9/._-]+|GEM\/\d{4}\/[A-Z]\/\d+)\b/i
  );
  return match ? match[1].trim() : null;
}

export function parseCdacHtml(html: string): NormalizedLiveTender[] {
  const $ = cheerio.load(html);
  const tenders: NormalizedLiveTender[] = [];
  const seen = new Set<string>();

  const rows = $(
    "table tbody tr, table tr, .tender-list li, .accordion-item, .panel, main a[href$='.pdf'], ul li a[href*='tender']"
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
      /^sr\.?\s*no|^s\.?\s*no|^sl\.?\s*no|^tender\s*no/i.test(text) ||
      /no\s+(?:active\s+)?tenders?\s+found/i.test(text)
    ) {
      continue;
    }

    const anchors = isAnchor ? [el] : $(el).find("a").toArray();
    const docs: OfficialDocument[] = [];
    let bestTitle = "";

    for (const a of anchors) {
      const href = $(a).attr("href");
      const url = resolveUrl(CDAC_URL, href);
      const linkText = $(a).text().replace(/\s+/g, " ").trim();
      if (!url) continue;

      if (
        /\.pdf(\?|$)/i.test(url) ||
        /tender|corrigend|download|docs/i.test(url)
      ) {
        const fileName =
          url.split("/").pop()?.split("?")[0] || "CDAC_Tender.pdf";
        docs.push({
          id: `cdac-doc-${docs.length + 1}-${fileName.slice(0, 14)}`,
          title: linkText || "C-DAC Tender Document",
          type: classifyDocType(`${linkText} ${fileName}`),
          fileName: fileName.toLowerCase().endsWith(".pdf")
            ? fileName
            : `${fileName}.pdf`,
          fileSize: "Portal PDF",
          publishedDate: null,
          sourcePortalUrl: CDAC_URL,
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
      for (const td of $(el).find("td, h3, h4, strong").toArray()) {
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
      portal: "C-DAC",
      referenceNumber: extractRefNumber(text),
      title: bestTitle,
      department: "Centre for Development of Advanced Computing (C-DAC), MeitY",
      location: "Pune / Pan-India Centres",
      state: "Maharashtra",
      publishedDate,
      submissionDeadline,
      estimatedValueLakhs: null,
      emdAmountLakhs: null,
      sourceUrl: CDAC_URL,
      officialDocuments: docs,
    });
  }

  return tenders.slice(0, 25);
}

export const cdacConnector: PortalConnector = {
  id: "cdac",
  portal: "C-DAC",
  name: "C-DAC Tenders",
  sourceUrl: CDAC_URL,
  async fetchTenders(timeoutMs = 15000): Promise<ConnectorResult> {
    const syncedAt = new Date().toISOString();
    const res = await fetchPortalHtml(CDAC_URL, timeoutMs);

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
          : res.errorMessage || "Unable to reach C-DAC tenders portal.",
        syncedAt,
      };
    }

    const tenders = parseCdacHtml(res.html);
    return {
      connectorId: this.id,
      portal: this.portal,
      name: this.name,
      sourceUrl: this.sourceUrl,
      status: "synced",
      tenders,
      message:
        tenders.length > 0
          ? `Fetched ${tenders.length} live tender(s) from C-DAC.`
          : "Connected to C-DAC; 0 structured tender rows matched (empty page or markup change).",
      syncedAt,
    };
  },
};
