import { EvaluatedTender } from "@/context/TenderContext";
import { CompanyProfile } from "@/types/tender";
import {
  formatDateIST,
  formatINRFromLakhs,
  getTodayISTIso,
} from "@/lib/formatters";
import { getAverageTurnoverLakhs } from "@/lib/eligibility-engine";
import { escapeSafeCsvCell } from "@/lib/security/csv-sanitize";

export function exportEligibilityReportCsv(
  items: EvaluatedTender[],
  profile: CompanyProfile
): void {
  const headers = [
    "Tender ID",
    "Portal",
    "Domain",
    "Title",
    "Department",
    "Location",
    "Published Date",
    "Deadline Date",
    "Est. Value (INR)",
    "EMD (INR)",
    "Classification",
    "Classification Label",
    "Eligible to Bid",
    "Readiness Score",
    "Exemption Tags",
    "Top Compliance Gaps",
  ];

  const rows = items.map(({ tender, evaluation }) => [
    tender.tenderNumber,
    tender.portal,
    tender.domain,
    tender.title,
    tender.department,
    tender.location,
    tender.publishedDate ?? "Not Mentioned",
    tender.deadlineDate ?? "Not Mentioned",
    formatINRFromLakhs(tender.estimatedValueLakhs),
    formatINRFromLakhs(tender.requirements.emdAmountLakhs),
    evaluation.classification,
    evaluation.classificationLabel,
    evaluation.eligibleToBid ? "YES" : "NO",
    `${evaluation.readinessScore}/100`,
    evaluation.exemptionTags.join("; ") || "-",
    evaluation.complianceGaps.slice(0, 2).join(" | ") || "None",
  ]);

  const csvBody = [
    headers.map(escapeSafeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeSafeCsvCell).join(",")),
  ].join("\r\n");

  const blob = new Blob([`\uFEFF${csvBody}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slug = profile.companyName.replace(/[^a-zA-Z0-9]/g, "_");
  a.href = url;
  a.download = `TenderIQ_Eligibility_Report_${slug}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function openPrintableEligibilityReport(
  items: EvaluatedTender[],
  profile: CompanyProfile
): void {
  const avgTurnover = getAverageTurnoverLakhs(profile);
  const eligible = items.filter((i) => i.evaluation.eligibleToBid);
  const totalValue = eligible.reduce(
    (s, i) => s + (i.tender.estimatedValueLakhs ?? 0),
    0
  );

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const tableRows = items
    .map(
      ({ tender, evaluation }) => `
      <tr>
        <td style="font-family:monospace;font-size:11px;">${escapeHtml(tender.tenderNumber)}<br/><span style="color:#64748B;">${escapeHtml(tender.portal)}</span></td>
        <td><strong>${escapeHtml(tender.title)}</strong><br/><span style="color:#64748B;font-size:11px;">${escapeHtml(tender.department)}</span></td>
        <td>${formatINRFromLakhs(tender.estimatedValueLakhs)}</td>
        <td>${formatDateIST(tender.deadlineDate)}</td>
        <td><strong>${evaluation.classification}</strong> · ${escapeHtml(evaluation.classificationLabel)}</td>
        <td style="font-family:monospace;"><strong>${evaluation.readinessScore}/100</strong></td>
        <td style="font-size:11px;">${escapeHtml(evaluation.headlineVerdict)}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>TenderIQ AI — Eligibility Report (${escapeHtml(profile.companyName)})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; margin: 28px; font-size: 12px; }
    h1 { font-size: 18px; margin: 0 0 4px 0; color: #0F172A; }
    .meta { color: #64748B; font-size: 11px; margin-bottom: 16px; }
    .kpis { display: flex; gap: 12px; margin-bottom: 18px; }
    .kpi { border: 1px solid #E2E8F0; border-radius: 6px; padding: 10px 14px; flex: 1; background: #F8FAFC; }
    .kpi-label { color: #64748B; font-size: 10px; text-transform: uppercase; }
    .kpi-val { font-size: 16px; font-weight: 600; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #E2E8F0; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #F1F5F9; font-size: 11px; color: #334155; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
    <svg width="28" height="28" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M6 9 H15 L24 24 V41 H15 V17 H6 Z" fill="#0F172A"/>
      <path d="M17.5 9 H26 L31.5 14.5 L25.5 21.5 L17.5 9 Z" fill="#0F766E"/>
      <path d="M24.5 23.5 L29.5 18.5 L33 21.5 L43 7 L33.5 26.5 H26.5 Z" fill="#14B8A6"/>
    </svg>
    <h1 style="margin:0;">TenderIQ <span style="color:#0F766E;">AI</span> — Tender Eligibility Matrix Report</h1>
  </div>
  <div class="meta">
    Entity: <strong>${escapeHtml(profile.companyName)}</strong> (${escapeHtml(profile.entityType)}) |
    DPIIT: ${profile.dpiitRegistered ? escapeHtml(profile.dpiitNumber) : "No"} |
    Udyam: ${profile.udyamRegistered ? escapeHtml(`${profile.msmeCategory} (${profile.udyamNumber})`) : "No"} |
    3-Yr Avg Turnover: ${formatINRFromLakhs(avgTurnover)} |
    Generated: ${formatDateIST(getTodayISTIso())}
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Filtered Tenders</div><div class="kpi-val">${items.length}</div></div>
    <div class="kpi"><div class="kpi-label">Eligible (S1–S5)</div><div class="kpi-val">${eligible.length}</div></div>
    <div class="kpi"><div class="kpi-label">Addressable Value</div><div class="kpi-val">${formatINRFromLakhs(totalValue)}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Tender Ref / Portal</th>
        <th>Title & Department</th>
        <th>Est. Value</th>
        <th>Deadline</th>
        <th>Classification</th>
        <th>Readiness</th>
        <th>Verdict Summary</th>
      </tr>
    </thead>
    <tbody>${tableRows}</tbody>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  const w = window.open("", "_blank", "noopener,noreferrer");
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}
