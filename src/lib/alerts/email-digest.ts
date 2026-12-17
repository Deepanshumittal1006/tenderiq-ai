import { evaluateTenderEligibility } from "@/lib/eligibility-engine";
import { formatDateIST, formatINRFromLakhs } from "@/lib/formatters";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import {
  AlertPreferences,
  ClassificationCode,
  CompanyProfile,
  EligibilityResult,
  Tender,
} from "@/types/tender";

export interface DigestMatchItem {
  tender: Tender;
  evaluation: EligibilityResult;
  fingerprint: string;
  hasRecentUpdate: boolean;
}

const PRIORITY_RANK: Record<ClassificationCode, number> = {
  S4: 1,
  S2: 2,
  S3: 3,
  S1: 4,
  S5: 5,
  S6: 6,
  S7: 7,
};

const BADGE_COLORS: Record<
  ClassificationCode,
  { bg: string; fg: string; border: string }
> = {
  S1: { bg: "#ECFDF5", fg: "#065F46", border: "#A7F3D0" },
  S2: { bg: "#F0FDFA", fg: "#115E59", border: "#99F6E4" },
  S3: { bg: "#F0F9FF", fg: "#075985", border: "#BAE6FD" },
  S4: { bg: "#EEF2FF", fg: "#3730A3", border: "#C7D2FE" },
  S5: { bg: "#FFFBEB", fg: "#92400E", border: "#FDE68A" },
  S6: { bg: "#FFF7ED", fg: "#9A3412", border: "#FED7AA" },
  S7: { bg: "#FEF2F2", fg: "#991B1B", border: "#FECACA" },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildAlertFingerprint(tender: Tender): string {
  const deadline = tender.deadlineDate ?? "none";
  const updCount = tender.updates.length;
  const latestUpd = tender.updates[0]?.date ?? "none";
  return `${deadline}|${updCount}|${latestUpd}`;
}

export function rankAlertMatches(
  tenders: Tender[],
  profile: CompanyProfile,
  prefs: Pick<AlertPreferences, "includeCorrigenda" | "minMatchOnly" | "lastAlertSentAt">
): DigestMatchItem[] {
  const sinceMs = prefs.lastAlertSentAt
    ? Date.parse(prefs.lastAlertSentAt)
    : Number.NaN;

  const out: DigestMatchItem[] = [];

  for (const tender of tenders) {
    const syncedMs = tender.syncedAt ? Date.parse(tender.syncedAt) : Number.NaN;
    const latestUpdate = tender.updates[0];
    const updateMs = latestUpdate ? Date.parse(latestUpdate.date) : Number.NaN;
    const hasRecentUpdate =
      tender.updates.length > 0 &&
      (Number.isNaN(sinceMs) || (!Number.isNaN(updateMs) && updateMs >= sinceMs - 86_400_000));

    // Filter out stale tenders when lastAlertSentAt is present, unless a corrigendum arrived
    if (!Number.isNaN(sinceMs)) {
      const isNewlySynced = !Number.isNaN(syncedMs) && syncedMs > sinceMs;
      if (!isNewlySynced && !(prefs.includeCorrigenda && hasRecentUpdate)) {
        continue;
      }
    }

    const evaluation = evaluateTenderEligibility(tender, profile);
    if (prefs.minMatchOnly && evaluation.classification === "S7") {
      continue;
    }

    out.push({
      tender,
      evaluation,
      fingerprint: buildAlertFingerprint(tender),
      hasRecentUpdate,
    });
  }

  out.sort((a, b) => {
    const rA = PRIORITY_RANK[a.evaluation.classification];
    const rB = PRIORITY_RANK[b.evaluation.classification];
    if (rA !== rB) return rA - rB;
    return b.evaluation.readinessScore - a.evaluation.readinessScore;
  });

  return out;
}

export function buildDigestEmailHtml(params: {
  companyName: string;
  matches: DigestMatchItem[];
  appUrl: string;
  isTest?: boolean;
}): string {
  const { companyName, matches, appUrl, isTest = false } = params;
  const safeAppUrl = sanitizeExternalHttpUrl(appUrl) ?? "https://tenderiq-ai.vercel.app";

  const rowsHtml = matches
    .slice(0, 15)
    .map(({ tender, evaluation, hasRecentUpdate }) => {
      const badge = BADGE_COLORS[evaluation.classification];
      const portalUrl =
        sanitizeExternalHttpUrl(tender.sourceUrl) ??
        sanitizeExternalHttpUrl(tender.officialDocuments[0]?.sourcePortalUrl) ??
        safeAppUrl;
      const latestCorrigendum = tender.updates[0];

      return `
      <tr>
        <td style="padding:14px 16px;border-bottom:1px solid #E2E8F0;background:#FFFFFF;">
          <div style="margin-bottom:6px;">
            <span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;background:${badge.bg};color:${badge.fg};border:1px solid ${badge.border};">
              ${escapeHtml(evaluation.classification)} · ${escapeHtml(evaluation.classificationLabel)} (${evaluation.readinessScore}/100)
            </span>
            <span style="display:inline-block;margin-left:6px;padding:2px 7px;border-radius:4px;font-size:11px;background:#F1F5F9;color:#334155;border:1px solid #E2E8F0;">
              ${escapeHtml(tender.portal)}
            </span>
            ${
              hasRecentUpdate && latestCorrigendum
                ? `<span style="display:inline-block;margin-left:6px;padding:2px 7px;border-radius:4px;font-size:11px;background:#FFF7ED;color:#9A3412;border:1px solid #FED7AA;">Corrigendum: ${escapeHtml(latestCorrigendum.type)}</span>`
                : ""
            }
          </div>
          <div style="font-size:14px;font-weight:600;color:#0F172A;line-height:1.4;">
            ${escapeHtml(tender.title)}
          </div>
          <div style="margin-top:4px;font-size:12px;color:#64748B;">
            ${escapeHtml(tender.department)} · Ref: <span style="font-family:monospace;color:#334155;">${escapeHtml(tender.tenderNumber)}</span>
          </div>
          <div style="margin-top:8px;font-size:12px;color:#334155;">
            <strong>Est. Value:</strong> ${escapeHtml(formatINRFromLakhs(tender.estimatedValueLakhs))}
            &nbsp;&nbsp;|&nbsp;&nbsp;
            <strong>Deadline:</strong> ${escapeHtml(formatDateIST(tender.deadlineDate))}
            &nbsp;&nbsp;|&nbsp;&nbsp;
            <a href="${escapeHtml(portalUrl)}" style="color:#0F766E;font-weight:600;text-decoration:none;">View on Portal →</a>
          </div>
        </td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:660px;margin:0 auto;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;background:#FFFFFF;">
    <tr>
      <td style="padding:20px 22px;background:#0F172A;color:#FFFFFF;">
        <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;">
          TenderIQ <span style="color:#14B8A6;">AI</span> · ${isTest ? "Test Alert Digest" : "Daily Tender & Corrigendum Digest"}
        </div>
        <div style="margin-top:4px;font-size:12px;color:#CBD5E1;">
          ${matches.length} matched government opportunity(ies) for <strong>${escapeHtml(companyName)}</strong>
        </div>
      </td>
    </tr>
    ${rowsHtml}
    <tr>
      <td style="padding:16px 22px;background:#F8FAFC;text-align:center;">
        <a href="${escapeHtml(safeAppUrl)}" style="display:inline-block;padding:10px 18px;border-radius:6px;background:#0F766E;color:#FFFFFF;font-size:13px;font-weight:600;text-decoration:none;">
          Open TenderIQ AI Workspace
        </a>
        <div style="margin-top:10px;font-size:11px;color:#64748B;">
          Evaluated across 12 GoI procurement rules. Manage alert preferences in Tracked &amp; Alerts.
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
