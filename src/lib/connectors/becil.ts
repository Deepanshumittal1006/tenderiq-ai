import * as cheerio from "cheerio";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { fetchPortalHtml, resolveUrl } from "@/lib/connectors/http";
import {
  ConnectorResult,
  NormalizedLiveTender,
  PortalConnector,
} from "@/lib/connectors/types";
import { OfficialDocument, OfficialDocumentType } from "@/types/tender";

const BECIL_URL = "https://www.becil.com/tenders";

function classifyDocType(label: string): OfficialDocumentType {
  const l = label.toLowerCase();
  if (/corrigend|addend|extend|extension/.test(l)) return "Corrigendum";
  if (/pre-?bid|minutes/.test(l)) return "Pre-Bid Minutes";
  if (/boq|bill of quant/.test(l)) return "BOQ";
  if (/nit|notice/.test(l)) return "NIT";
  return "RFP";
}

function extractRefNumber(text: string): string | null {
  const match = text.match(
    /\b(BECIL\/[A-Z0-9/._-]+|EOI[-\s]?No\.?\s*[:#-]?\s*[A-Z0-9/._-]+|GEM\/\d{4}\/[A-Z]\/\d+)\b/i
  );
  return match ? match[1].trim() : null;
}

export function parseBecilHtml(html: string): NormalizedLiveTender[] {
  const $ = cheerio.load(html);
  const tenders: NormalizedLiveTender[] = [];
  const seenTitles = new Set<string>();

  const rows = $("table tbody tr, table tr").toArray();
  for (const row of rows) {
    const cells = $(row).find("td");
    if (cells.length < 2) continue;

    const fullRowText = $(row).text().replace(/\s+/g, " ").trim();
    if (!fullRowText || /^sr\.?\s*no|^s\.?\s*no/i.test(fullRowText)) continue;

    // Locate links in row
    const links = $(row).find("a").toArray();
    const docs: OfficialDocument[] = [];
    let bestTitle = "";

    for (const a of links) {
      const href = $(a).attr("href");
      const url = resolveUrl(BECIL_URL, href);
      const linkText = $(a).text().replace(/\s+/g, " ").trim();
      if (!url) continue;

      if (
        /\.pdf(\?|$)/i.test(url) ||
        /tender|eoi|rfp|corrigend|download|uploads/i.test(url + " " + linkText)
      ) {
        const docTitle = linkText || "BECIL Tender Document";
        const fileName =
          url.split("/").pop()?.split("?")[0] || "BECIL_Document.pdf";
        docs.push({
          id: `becil-doc-${docs.length + 1}-${fileName.slice(0, 16)}`,
          title: docTitle,
          type: classifyDocType(docTitle + " " + fileName),
          fileName: fileName.toLowerCase().endsWith(".pdf")
            ? fileName
            : `${fileName}.pdf`,
          fileSize: "Portal PDF",
          publishedDate: null,
          sourcePortalUrl: BECIL_URL,
          downloadUrl: url,
        });
      }

      if (linkText.length > bestTitle.length && !/^view|download|click/i.test(linkText)) {
        bestTitle = linkText;
      }
    }

    if (!bestTitle) {
      // Fall back to longest non-date cell text
      for (const cell of cells.toArray()) {
        const cText = $(cell).text().replace(/\s+/g, " ").trim();
        if (
          cText.length > bestTitle.length &&
          cText.length > 15 &&
          !/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(cText)
        ) {
          bestTitle = cText;
        }
      }
    }

    if (!bestTitle || bestTitle.length < 10) continue;
    const normKey = bestTitle.toLowerCase();
    if (seenTitles.has(normKey)) continue;
    seenTitles.add(normKey);

    // Extract dates from cells
    const parsedDates: string[] = [];
    for (const cell of cells.toArray()) {
      const d = parseIndianPortalDate($(cell).text());
      if (d) parsedDates.push(d);
    }

    const publishedDate = parsedDates[0] ?? null;
    const submissionDeadline =
      parsedDates.length >= 2 ? parsedDates[parsedDates.length - 1] : null;

    docs.forEach((d) => {
      if (!d.publishedDate && publishedDate) d.publishedDate = publishedDate;
    });

    tenders.push({
      portal: "BECIL",
      referenceNumber: extractRefNumber(fullRowText),
      title: bestTitle,
      department: "Broadcast Engineering Consultants India Ltd. (BECIL)",
      location: "Noida / New Delhi",
      state: "Delhi",
      publishedDate,
      submissionDeadline,
      estimatedValueLakhs: null,
      emdAmountLakhs: null,
      sourceUrl: BECIL_URL,
      officialDocuments: docs,
    });
  }

  return tenders.slice(0, 25);
}

export const becilConnector: PortalConnector = {
  id: "becil",
  portal: "BECIL",
  name: "BECIL Tenders & EOIs",
  sourceUrl: BECIL_URL,
  async fetchTenders(timeoutMs = 15000): Promise<ConnectorResult> {
    const syncedAt = new Date().toISOString();
    const res = await fetchPortalHtml(BECIL_URL, timeoutMs);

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
          : res.errorMessage || "Unable to reach BECIL tenders portal.",
        syncedAt,
      };
    }

    const tenders = parseBecilHtml(res.html);
    return {
      connectorId: this.id,
      portal: this.portal,
      name: this.name,
      sourceUrl: this.sourceUrl,
      status: "synced",
      tenders,
      message:
        tenders.length > 0
          ? `Fetched ${tenders.length} live tender listing(s) from BECIL.`
          : "Connected to BECIL; no structured tender rows matched current markup.",
      syncedAt,
    };
  },
};
