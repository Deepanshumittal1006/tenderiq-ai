import ExcelJS from "exceljs";
import { BidSynopsisRow, CustomTemplateAnswer, Tender } from "@/types/tender";
import { neutralizeFormulaInjection } from "@/lib/security/csv-sanitize";

function downloadBufferAsXlsx(filename: string, buffer: ArrayBuffer) {
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportBidSynopsisXlsx(
  tender: Tender,
  rows: BidSynopsisRow[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "TenderIQ AI";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("SYNOPSIS", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "S.No", key: "sNo", width: 9 },
    { header: "Bid Synopsis", key: "label", width: 44 },
    { header: "Details", key: "detail", width: 78 },
  ];

  // Style Header Row
  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "medium", color: { argb: "FF0F766E" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  rows.forEach((row) => {
    const safeLabel = neutralizeFormulaInjection(row.label);
    const safeDetail = neutralizeFormulaInjection(row.detail);
    const added = sheet.addRow({
      sNo: row.sNo,
      label: safeLabel,
      detail: safeDetail,
    });
    const detailLines = safeDetail
      .split("\n")
      .reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / 72)), 0);
    const labelLines = Math.max(1, Math.ceil(safeLabel.length / 40));
    added.height = Math.max(20, Math.min(220, Math.max(detailLines, labelLines) * 15 + 6));
    added.eachCell((cell, colNumber) => {
      cell.font = {
        name: "Calibri",
        size: 10.5,
        bold: colNumber === 2,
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

  const slug =
    tender.tenderNumber && tender.tenderNumber !== "Not Mentioned"
      ? tender.tenderNumber.replace(/[^a-zA-Z0-9_-]/g, "_")
      : tender.id;

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBufferAsXlsx(`${slug}_Bid_Synopsis.xlsx`, buffer);
}

export async function exportCustomTemplateXlsx(
  tender: Tender,
  templateName: string,
  answers: CustomTemplateAnswer[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "TenderIQ AI";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("CUSTOM_LIST", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "S.No", key: "sNo", width: 9 },
    { header: "Field / Requirement", key: "field", width: 46 },
    { header: "Extracted Value / Answer", key: "answer", width: 76 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "medium", color: { argb: "FF0F766E" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  answers.forEach((item, idx) => {
    const added = sheet.addRow({
      sNo: idx + 1,
      field: neutralizeFormulaInjection(item.field),
      answer: neutralizeFormulaInjection(item.answer),
    });
    added.eachCell((cell, colNumber) => {
      cell.font = {
        name: "Calibri",
        size: 10.5,
        bold: colNumber === 2,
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

  const tSlug =
    tender.tenderNumber && tender.tenderNumber !== "Not Mentioned"
      ? tender.tenderNumber.replace(/[^a-zA-Z0-9_-]/g, "_")
      : tender.id;
  const tplSlug = templateName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBufferAsXlsx(`${tSlug}_${tplSlug}_Filled.xlsx`, buffer);
}
