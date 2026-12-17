import ExcelJS from "exceljs";
import { PreBidDraft, PreBidTenderInput } from "@/lib/pre-bid-queries";
import { neutralizeFormulaInjection } from "@/lib/security/csv-sanitize";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function makeSlug(referenceId: string): string {
  const base =
    referenceId && referenceId !== "Not Mentioned"
      ? referenceId
      : "Tender";
  return base.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
}

export async function exportPreBidQueriesXlsx(
  tender: PreBidTenderInput,
  draft: PreBidDraft
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "TenderIQ AI";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("PRE_BID_QUERIES", {
    views: [{ state: "frozen", ySplit: 6 }],
  });

  sheet.columns = [
    { key: "srNo", width: 8 },
    { key: "clauseRef", width: 24 },
    { key: "rfpRequirement", width: 28 },
    { key: "issueConcern", width: 34 },
    { key: "requestedAmendment", width: 42 },
    { key: "policyReference", width: 32 },
  ];

  // Tender Header Block (Rows 1-4)
  const metaRows: [string, string][] = [
    ["Tender Title", tender.title],
    ["Tender Ref / Portal", `${tender.referenceId || "Not Mentioned"} (${tender.portal})`],
    ["Department", tender.department || "Not Mentioned"],
    ["Submission Deadline", tender.submissionDeadline || "Not Mentioned"],
  ];

  metaRows.forEach(([label, value], idx) => {
    const r = sheet.getRow(idx + 1);
    r.getCell(1).value = neutralizeFormulaInjection(label);
    r.getCell(1).font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF0F172A" } };
    r.getCell(2).value = neutralizeFormulaInjection(value);
    r.getCell(2).font = { name: "Calibri", size: 10, color: { argb: "FF334155" } };
    sheet.mergeCells(idx + 1, 2, idx + 1, 6);
  });

  // Blank spacer row (Row 5)
  sheet.addRow([]);

  // Table Header Row (Row 6)
  const headerValues = [
    "Sr.",
    "Clause / Ref",
    "RFP Requirement",
    "Issue / Concern",
    "Requested Amendment",
    "Policy Reference",
  ];
  const headerRow = sheet.getRow(6);
  headerRow.values = headerValues;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = {
      name: "Calibri",
      size: 10.5,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "medium", color: { argb: "FF0F766E" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  // Query Rows
  draft.queries.forEach((q, idx) => {
    const row = sheet.addRow([
      q.srNo || idx + 1,
      neutralizeFormulaInjection(q.clauseRef),
      neutralizeFormulaInjection(q.rfpRequirement),
      neutralizeFormulaInjection(q.issueConcern),
      neutralizeFormulaInjection(q.requestedAmendment),
      neutralizeFormulaInjection(q.policyReference),
    ]);

    const maxLen = Math.max(
      q.rfpRequirement.length,
      q.issueConcern.length,
      q.requestedAmendment.length,
      q.policyReference.length
    );
    row.height = Math.max(24, Math.min(180, Math.ceil(maxLen / 35) * 15 + 8));

    row.eachCell((cell, colNumber) => {
      cell.font = {
        name: "Calibri",
        size: 10,
        color: { argb: colNumber === 1 ? "FF64748B" : "FF0F172A" },
      };
      cell.alignment = {
        vertical: "top",
        horizontal: colNumber === 1 ? "center" : "left",
        wrapText: true,
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(`PreBid_Queries_${makeSlug(tender.referenceId)}.xlsx`, blob);
}

export function exportPreBidRepresentationDoc(
  tender: PreBidTenderInput,
  draft: PreBidDraft
): void {
  const safeTitle = escapeHtml(tender.title);
  const safeRef = escapeHtml(tender.referenceId || "Not Mentioned");
  const safePortal = escapeHtml(tender.portal);
  const safeDept = escapeHtml(tender.department || "Not Mentioned");
  const safeDeadline = escapeHtml(tender.submissionDeadline || "Not Mentioned");
  const safeSubject = escapeHtml(draft.emailSubject);
  const safeBody = escapeHtml(draft.emailBody);

  const tableRowsHtml = draft.queries
    .map(
      (q, idx) => `
      <tr>
        <td style="text-align:center;">${escapeHtml(String(q.srNo || idx + 1))}</td>
        <td>${escapeHtml(q.clauseRef)}</td>
        <td>${escapeHtml(q.rfpRequirement)}</td>
        <td>${escapeHtml(q.issueConcern)}</td>
        <td>${escapeHtml(q.requestedAmendment)}</td>
        <td>${escapeHtml(q.policyReference)}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8" />
<title>Pre-Bid Representation - ${safeRef}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #0F172A; margin: 28px; }
  h1 { font-size: 14pt; color: #0F172A; margin-bottom: 4px; }
  h2 { font-size: 11.5pt; color: #0F766E; margin-top: 18px; margin-bottom: 6px; }
  .meta { font-size: 10pt; color: #334155; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9.5pt; }
  th { background-color: #F1F5F9; color: #0F172A; text-align: left; padding: 6px; border: 1px solid #CBD5E1; }
  td { padding: 6px; border: 1px solid #E2E8F0; vertical-align: top; }
  pre { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; white-space: pre-wrap; background: #F8FAFC; border: 1px solid #E2E8F0; padding: 12px; }
</style>
</head>
<body>
  <h1>Pre-Bid Clarification &amp; Representation</h1>
  <div class="meta">
    <strong>Tender:</strong> ${safeTitle}<br/>
    <strong>Reference ID:</strong> ${safeRef} (${safePortal})<br/>
    <strong>Department:</strong> ${safeDept}<br/>
    <strong>Submission Deadline:</strong> ${safeDeadline}
  </div>

  <h2>1. Pre-Bid Queries Table</h2>
  <table>
    <thead>
      <tr>
        <th style="width:40px;">Sr.</th>
        <th style="width:110px;">Clause / Ref</th>
        <th style="width:130px;">RFP Requirement</th>
        <th style="width:150px;">Issue / Concern</th>
        <th style="width:190px;">Requested Amendment</th>
        <th style="width:140px;">Policy Reference</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
  </table>

  <h2>2. Formal Representation Email</h2>
  <p><strong>Subject:</strong> ${safeSubject}</p>
  <pre>${safeBody}</pre>
</body>
</html>`;

  const blob = new Blob([html], { type: "application/msword;charset=utf-8" });
  downloadBlob(`PreBid_Representation_${makeSlug(tender.referenceId)}.doc`, blob);
}
