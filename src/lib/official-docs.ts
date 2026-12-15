import { OfficialDocument, Tender } from "@/types/tender";
import { formatDateIST, formatINRFromLakhs } from "@/lib/formatters";
import { getPdfBlob } from "@/lib/pdf-storage";
import { escapeSafeCsvCell } from "@/lib/security/csv-sanitize";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";

function escapePdfText(input: string): string {
  // Replace non-ASCII symbols (e.g. ₹) with ASCII-safe Rs. for WinAnsi PDF font compatibility
  const ascii = input
    .replace(/₹/g, "Rs. ")
    .replace(/–|—/g, "-")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, " ");
  return ascii.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrapLine(line: string, maxLen = 84): string[] {
  if (line.length <= maxLen) return [line];
  const words = line.split(" ");
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > maxLen) {
      if (cur) out.push(cur);
      cur = w;
    } else {
      cur = (cur + " " + w).trim();
    }
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * Generates a standards-compliant single/multi-line PDF 1.4 Blob with real text objects
 * so downloaded Govt NIT/RFP/ATC/Corrigendum PDFs open cleanly in any PDF viewer.
 */
export function buildSimplePdfBlob(lines: string[]): Blob {
  const wrapped = lines.flatMap((l) => wrapLine(l)).slice(0, 52);
  const contentOps = [
    "BT",
    "/F1 10 Tf",
    "48 760 Td",
    "14 TL",
    ...wrapped.map((line, i) =>
      i === 0
        ? `(${escapePdfText(line)}) Tj`
        : `T* (${escapePdfText(line)}) Tj`
    ),
    "ET",
  ].join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${contentOps.length} >>\nstream\n${contentOps}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

function buildBoqCsvBlob(tender: Tender): Blob {
  const header = ["Item ID", "Item Name", "Category", "Qty", "Unit", "Technical Spec", "Preferred OEM"];
  const rows = tender.boq.map((b) => [
    b.id,
    b.itemName,
    b.category,
    b.qty,
    b.unit,
    b.specSummary,
    b.preferredOem ?? "Open / Equivalent",
  ]);
  const csv = [
    header.map(escapeSafeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeSafeCsvCell).join(",")),
  ].join("\r\n");
  return new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
}

function buildOfficialDocumentPdfLines(
  doc: OfficialDocument,
  tender: Tender
): string[] {
  const base = [
    `GOVERNMENT TENDER DOCUMENT (${doc.type})`,
    `================================================================`,
    `Document Title:    ${doc.title}`,
    `Tender Reference:  ${tender.tenderNumber} (${tender.portal})`,
    `Tender Title:      ${tender.title}`,
    `Issuing Dept:      ${tender.department}`,
    `Location:          ${tender.location}`,
    `Published Date:    ${formatDateIST(doc.publishedDate)}`,
    `Submission Due:    ${formatDateIST(tender.deadlineDate)}`,
    `Estimated Value:   ${formatINRFromLakhs(tender.estimatedValueLakhs)}`,
    `EMD Amount:        ${formatINRFromLakhs(tender.requirements.emdAmountLakhs)}`,
    `Portal Source:     ${doc.sourcePortalUrl}`,
    `----------------------------------------------------------------`,
    ``,
  ];

  if (doc.type === "NIT") {
    return [
      ...base,
      `NOTICE INVITING TENDER (NIT) SUMMARY:`,
      tender.aiSummary,
      ``,
      `KEY PRE-QUALIFICATION SNAPSHOT:`,
      `- Min Avg Turnover: ${formatINRFromLakhs(tender.requirements.minAvgTurnoverLakhs)} (Waiver Allowed: ${tender.requirements.turnoverWaiverAllowed ? "YES" : "NO"})`,
      `- Min Similar WOs:  ${tender.requirements.minSimilarWorkCount} x ${formatINRFromLakhs(tender.requirements.minSingleWorkValueLakhs)} (Waiver Allowed: ${tender.requirements.experienceWaiverAllowed ? "YES" : "NO"})`,
      `- EMD Exemption:    ${tender.requirements.emdWaiverAllowed ? "Permitted for DPIIT Startups & Udyam MSEs" : "Not Exempted"}`,
    ];
  }

  if (doc.type === "Corrigendum" || doc.type === "Pre-Bid Minutes") {
    return [
      ...base,
      `CORRIGENDA & PRE-BID CLARIFICATIONS:`,
      ...tender.updates.flatMap((u) => [
        `[${u.corrigendumNo} | ${formatDateIST(u.date)} | ${u.type}]`,
        `  ${u.summary}`,
        ``,
      ]),
    ];
  }

  return [
    ...base,
    `EXTRACTED CLAUSES & TERMS:`,
    ...tender.clauses.flatMap((c) => [
      `[${c.clauseRef} | Page ${c.pageNumber} | ${c.policyRef}]`,
      `  "${c.excerpt}"`,
      ``,
    ]),
    `REQUIRED CHECKLIST:`,
    ...tender.complianceChecklist.map(
      (chk, idx) => `${idx + 1}. [${chk.clauseRef}] ${chk.requirement} -> ${chk.documentRequired}`
    ),
  ];
}

function saveBlobToDisk(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadOfficialDocument(
  doc: OfficialDocument,
  tender: Tender
): Promise<void> {
  if (doc.blobKey) {
    const storedBlob = await getPdfBlob(doc.blobKey);
    if (storedBlob) {
      saveBlobToDisk(doc.fileName, storedBlob);
      return;
    }
  }

  if (doc.downloadUrl) {
    const safeUrl = sanitizeExternalHttpUrl(doc.downloadUrl);
    if (safeUrl) {
      window.open(safeUrl, "_blank", "noopener,noreferrer");
      return;
    }
  }

  if (doc.fileName.toLowerCase().endsWith(".csv")) {
    saveBlobToDisk(doc.fileName, buildBoqCsvBlob(tender));
    return;
  }

  const lines = buildOfficialDocumentPdfLines(doc, tender);
  saveBlobToDisk(doc.fileName, buildSimplePdfBlob(lines));
}

export async function downloadAllOfficialDocuments(
  tender: Tender
): Promise<void> {
  for (let i = 0; i < tender.officialDocuments.length; i++) {
    await downloadOfficialDocument(tender.officialDocuments[i], tender);
    if (i < tender.officialDocuments.length - 1) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}
