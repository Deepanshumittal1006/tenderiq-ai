import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { z } from "zod";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { fetchPortalHtml } from "@/lib/connectors/http";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import { jsonTenderStore } from "@/lib/storage/tender-store";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  CorrigendumUpdate,
  OfficialDocument,
  Tender,
  TenderUpdateWatchStatus,
} from "@/types/tender";

const CheckTenderUpdatesBodySchema = z.object({
  tenderNumber: z.string().trim().max(200).nullable().optional(),
  sourceUrl: z.string().trim().max(2000).nullable().optional(),
  currentDeadline: z.string().trim().max(40).nullable().optional(),
  knownDocumentUrls: z.array(z.string().trim().max(2000)).max(100).optional(),
});

const UPDATE_KEYWORD_RE =
  /\b(corrigendum|addendum|amendment|extension|extended)\b/i;

const DEADLINE_CONTEXT_RE =
  /\b(last\s*date|closing\s*date|submission\s*deadline|bid\s*end\s*date|extended\s*(?:upto|up\s*to|till|to)|extension|deadline)\b/i;

function normalizeTenderNumber(raw: string | null | undefined): string {
  if (!raw) return "";
  const cleaned = raw
    .toUpperCase()
    .trim()
    .replace(/\s+/g, "")
    .replace(/[\u2010-\u2015]/g, "-");
  if (
    !cleaned ||
    cleaned.length < 4 ||
    cleaned === "NOTMENTIONED" ||
    cleaned === "N/A" ||
    cleaned === "NA" ||
    cleaned === "TBD" ||
    cleaned === "UNKNOWN"
  ) {
    return "";
  }
  return cleaned;
}

function normalizeUrlKey(raw: string | null | undefined): string {
  if (!raw) return "";
  const safe = sanitizeExternalHttpUrl(raw);
  return safe ? safe.toLowerCase().replace(/\/+$/, "") : "";
}

function isIsoDateString(val: string | null | undefined): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

async function findMatchingLiveTender(
  normalizedRef: string
): Promise<Tender | null> {
  if (!normalizedRef) return null;

  try {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data, error } = await admin
        .from("live_tenders")
        .select("id, reference_number, source_url, data")
        .order("updated_at", { ascending: false })
        .limit(500);

      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const r = row as {
            id?: string;
            reference_number?: string | null;
            source_url?: string | null;
            data?: Tender | null;
          };
          const refKey = normalizeTenderNumber(r.reference_number);
          const dataRefKey = normalizeTenderNumber(r.data?.tenderNumber);
          if (refKey === normalizedRef || dataRefKey === normalizedRef) {
            if (r.data && r.data.id) {
              return {
                ...r.data,
                sourceUrl: r.data.sourceUrl ?? r.source_url ?? null,
              };
            }
          }
        }
        return null;
      }
    }

    const fallbackList = await jsonTenderStore.getLiveTenders();
    return (
      fallbackList.find(
        (t) => normalizeTenderNumber(t.tenderNumber) === normalizedRef
      ) ?? null
    );
  } catch {
    return null;
  }
}

export interface CheckTenderUpdatesResponse {
  status: TenderUpdateWatchStatus;
  checkedAt: string;
  message: string;
  matchedLiveTenderId: string | null;
  sourceUrl: string | null;
  deadlineDate: string | null;
  deadlineChanged: boolean;
  corrigenda: CorrigendumUpdate[];
  officialDocuments: OfficialDocument[];
}

export async function POST(req: NextRequest) {
  const rateLimited = enforceApiRateLimit(
    req,
    "check-tender-updates",
    20,
    60_000
  );
  if (rateLimited) return rateLimited;

  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = CheckTenderUpdatesBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload for update check." },
        { status: 400 }
      );
    }

    const checkedAt = new Date().toISOString();
    const todayDate = checkedAt.slice(0, 10);
    const {
      tenderNumber,
      sourceUrl: rawSourceUrl,
      currentDeadline: rawCurrentDeadline,
      knownDocumentUrls = [],
    } = parsed.data;

    const normalizedRef = normalizeTenderNumber(tenderNumber);
    const currentDeadline = parseIndianPortalDate(rawCurrentDeadline);
    const knownDocSet = new Set(
      knownDocumentUrls.map((u) => normalizeUrlKey(u)).filter(Boolean)
    );

    const validatedInputUrl = rawSourceUrl
      ? sanitizeExternalHttpUrl(rawSourceUrl)
      : null;

    if (rawSourceUrl && !validatedInputUrl) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid public HTTP/HTTPS official tender notice URL.",
        },
        { status: 400 }
      );
    }

    // Step A: Match against live_tenders database
    if (normalizedRef) {
      const matched = await findMatchingLiveTender(normalizedRef);
      if (matched) {
        const liveDeadline = parseIndianPortalDate(matched.deadlineDate);
        const deadlineChanged = Boolean(
          liveDeadline &&
            (!currentDeadline || liveDeadline !== currentDeadline)
        );

        const newDocs = (matched.officialDocuments ?? []).filter((doc) => {
          const dk = normalizeUrlKey(doc.downloadUrl || doc.sourcePortalUrl);
          return !dk || !knownDocSet.has(dk);
        });

        const corrigenda: CorrigendumUpdate[] = [...(matched.updates ?? [])];
        if (deadlineChanged && liveDeadline) {
          const alreadyHasDateNote = corrigenda.some((u) =>
            u.summary.includes(liveDeadline)
          );
          if (!alreadyHasDateNote) {
            const isExtension =
              !currentDeadline || liveDeadline > currentDeadline;
            corrigenda.unshift({
              id: `live-ext-${Date.now()}`,
              date: todayDate,
              corrigendumNo: "Live Sync Match",
              type: "Date Extension",
              summary: `Live portal record shows submission deadline ${liveDeadline} (previously ${currentDeadline ?? "Not Mentioned"}).`,
              impactOnStartup: isExtension ? "Positive" : "Restrictive",
            });
          }
        }

        const hasNewChanges =
          deadlineChanged ||
          corrigenda.length > 0 ||
          newDocs.length > 0;

        const safeMatchedUrl =
          sanitizeExternalHttpUrl(matched.sourceUrl) ?? validatedInputUrl;

        const payload: CheckTenderUpdatesResponse = {
          status: hasNewChanges ? "update_found" : "linked_live",
          checkedAt,
          message: hasNewChanges
            ? `Linked to live portal record (${matched.portal}) — updates detected.`
            : `Linked to live portal record (${matched.portal}). Currently up to date.`,
          matchedLiveTenderId: matched.id,
          sourceUrl: safeMatchedUrl,
          deadlineDate: liveDeadline ?? currentDeadline ?? null,
          deadlineChanged,
          corrigenda,
          officialDocuments: newDocs,
        };

        return NextResponse.json(payload);
      }
    }

    // Step B: Safe direct official URL check
    if (!validatedInputUrl) {
      const payload: CheckTenderUpdatesResponse = {
        status: "unreachable",
        checkedAt,
        message:
          "No matching live-synced tender found. Add an official tender notice URL to watch for corrigenda.",
        matchedLiveTenderId: null,
        sourceUrl: null,
        deadlineDate: currentDeadline ?? null,
        deadlineChanged: false,
        corrigenda: [],
        officialDocuments: [],
      };
      return NextResponse.json(payload);
    }

    const fetched = await fetchPortalHtml(validatedInputUrl, 12000);

    if (fetched.captchaOrBotBlocked) {
      const payload: CheckTenderUpdatesResponse = {
        status: "captcha_protected",
        checkedAt,
        message:
          "This portal uses CAPTCHA or anti-bot protection, so automated checks cannot verify updates. Open the official notice directly.",
        matchedLiveTenderId: null,
        sourceUrl: validatedInputUrl,
        deadlineDate: currentDeadline ?? null,
        deadlineChanged: false,
        corrigenda: [],
        officialDocuments: [],
      };
      return NextResponse.json(payload);
    }

    if (!fetched.ok) {
      const payload: CheckTenderUpdatesResponse = {
        status: "unreachable",
        checkedAt,
        message:
          "Could not safely reach the official tender URL. Ensure it is a valid HTTPS Indian government portal link.",
        matchedLiveTenderId: null,
        sourceUrl: validatedInputUrl,
        deadlineDate: currentDeadline ?? null,
        deadlineChanged: false,
        corrigenda: [],
        officialDocuments: [],
      };
      return NextResponse.json(payload);
    }

    // Parse accessible HTML safely with cheerio
    const $ = cheerio.load(fetched.html);
    $("script, style, noscript").remove();

    const discoveredDocs: OfficialDocument[] = [];
    const seenNewUrls = new Set<string>();
    const mentionUpdates: CorrigendumUpdate[] = [];
    const candidateDeadlineDates: string[] = [];

    $("a[href]").each((_, el) => {
      if (discoveredDocs.length >= 10) return false;
      const anchor = $(el);
      const text = anchor.text().replace(/\s+/g, " ").trim();
      const rawHref = anchor.attr("href");
      if (!rawHref) return;

      const combined = `${text} ${rawHref}`;
      if (!UPDATE_KEYWORD_RE.test(combined)) return;

      const resolved = sanitizeExternalHttpUrl(rawHref, validatedInputUrl);
      if (!resolved) return;

      const urlKey = normalizeUrlKey(resolved);
      if (!urlKey || knownDocSet.has(urlKey) || seenNewUrls.has(urlKey)) {
        return;
      }
      seenNewUrls.add(urlKey);

      const parentText = anchor.parent().text().replace(/\s+/g, " ").trim();
      const parsedDate =
        parseIndianPortalDate(text) ??
        parseIndianPortalDate(parentText) ??
        null;

      const label = (text || "Corrigendum / Amendment Notice").slice(0, 140);
      const isExtension = /\b(extension|extended)\b/i.test(combined);

      discoveredDocs.push({
        id: `watch-doc-${Date.now()}-${discoveredDocs.length}`,
        title: label,
        type: "Corrigendum",
        fileName: label.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "corrigendum.pdf",
        fileSize: "Live Link",
        publishedDate: parsedDate,
        sourcePortalUrl: validatedInputUrl,
        downloadUrl: resolved,
      });

      mentionUpdates.push({
        id: `watch-upd-${Date.now()}-${mentionUpdates.length}`,
        date: parsedDate ?? todayDate,
        corrigendumNo: "Notice Watch",
        type: isExtension ? "Date Extension" : "PQ Clarification",
        summary: `New portal link detected: ${label}`,
        impactOnStartup: isExtension ? "Positive" : "Neutral",
      });

      if (isExtension && isIsoDateString(parsedDate)) {
        candidateDeadlineDates.push(parsedDate);
      }
    });

    // Scan text blocks for explicit extended/closing dates near deadline keywords
    $("tr, li, p, div").each((_, el) => {
      const node = $(el);
      if (node.children().length > 6) return;
      const text = node.text().replace(/\s+/g, " ").trim();
      if (text.length < 10 || text.length > 320) return;
      if (!DEADLINE_CONTEXT_RE.test(text)) return;

      const foundDate = parseIndianPortalDate(text);
      if (!isIsoDateString(foundDate)) return;

      if (currentDeadline && foundDate > currentDeadline) {
        candidateDeadlineDates.push(foundDate);
      }
    });

    const latestDetectedDeadline =
      candidateDeadlineDates.length > 0
        ? candidateDeadlineDates.reduce((max, d) => (d > max ? d : max))
        : null;

    const deadlineChanged = Boolean(
      latestDetectedDeadline &&
        currentDeadline &&
        latestDetectedDeadline > currentDeadline
    );

    if (deadlineChanged && latestDetectedDeadline) {
      mentionUpdates.unshift({
        id: `watch-ext-${Date.now()}`,
        date: todayDate,
        corrigendumNo: "Deadline Check",
        type: "Date Extension",
        summary: `Official notice page mentions a later date (${latestDetectedDeadline}) than your saved deadline (${currentDeadline}). Please verify on the official portal.`,
        impactOnStartup: "Positive",
      });
    }

    const foundAny = discoveredDocs.length > 0 || deadlineChanged;
    const payload: CheckTenderUpdatesResponse = {
      status: foundAny ? "update_found" : "checked_no_change",
      checkedAt,
      message: foundAny
        ? `Detected ${discoveredDocs.length} new corrigendum/amendment link(s)${deadlineChanged ? " and a potential deadline extension" : ""}.`
        : "Checked official notice page — no new corrigenda or deadline extensions detected.",
      matchedLiveTenderId: null,
      sourceUrl: validatedInputUrl,
      deadlineDate: deadlineChanged ? latestDetectedDeadline : currentDeadline ?? null,
      deadlineChanged,
      corrigenda: mentionUpdates,
      officialDocuments: discoveredDocs,
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error(
      "[/api/check-tender-updates] Error:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Unable to check tender updates right now." },
      { status: 500 }
    );
  }
}
