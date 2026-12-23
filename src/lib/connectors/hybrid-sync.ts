import * as cheerio from "cheerio";
import type { Browser, Page } from "playwright";
import { becilConnector, parseBecilHtml } from "@/lib/connectors/becil";
import { cdacConnector, parseCdacHtml } from "@/lib/connectors/cdac";
import { parseIndianPortalDate } from "@/lib/connectors/date-parser";
import { dicConnector, parseDicHtml } from "@/lib/connectors/dic";
import { cpppConnector, gemConnector } from "@/lib/connectors/gem-cppp";
import {
  detectCaptchaOrBotBlock,
  resolveUrl,
} from "@/lib/connectors/http";
import { ALL_CONNECTORS, PORTAL_CONNECTORS } from "@/lib/connectors";
import { meityConnector, parseMeityHtml } from "@/lib/connectors/meity";
import { negdConnector, parseNegdHtml } from "@/lib/connectors/negd";
import { nicsiConnector, parseNicsiHtml } from "@/lib/connectors/nicsi";
import { nielitConnector, parseNielitHtml } from "@/lib/connectors/nielit";
import { parseStpiHtml, stpiConnector } from "@/lib/connectors/stpi";
import {
  ConnectorResult,
  NormalizedLiveTender,
  PortalConnector,
} from "@/lib/connectors/types";
import { validateAndResolveSafeUrl } from "@/lib/security/url-guard";
import { sanitizeFileName } from "@/lib/security/validation";
import {
  OfficialDocument,
  PortalConnectorId,
  PortalName,
} from "@/types/tender";

const PORTAL_TIMEOUT_MS = 45_000;
const VERCEL_FAST_TIMEOUT_MS = 7_500;
const GEM_MAX_BIDS = 30;
const GEM_MAX_PAGES = 4;

export class SyncInProgressError extends Error {
  constructor(message = "Sync already in progress") {
    super(message);
    this.name = "SyncInProgressError";
  }
}

let syncInProgress = false;

export function isSyncInProgress(): boolean {
  return syncInProgress;
}

interface PlaywrightTargetConfig {
  id: PortalConnectorId;
  portal: PortalName;
  name: string;
  url: string;
  fallbackUrl?: string;
  waitSelector: string;
  cheerioFallback: PortalConnector;
  parse: (html: string) => NormalizedLiveTender[];
}

const GEM_BIDS_URL = "https://bidplus.gem.gov.in/all-bids";

export function parseGemPlaywrightHtml(html: string): NormalizedLiveTender[] {
  const $ = cheerio.load(html);
  const out: NormalizedLiveTender[] = [];
  const seen = new Set<string>();

  $(".card, .bid-row, [id^='bid_']").each((_, el) => {
    const $el = $(el);
    const fullText = $el.text().replace(/\s+/g, " ").trim();
    if (!fullText || fullText.length < 15) return;

    const rawRefMatch = fullText.match(/\b(GEM\/\d{4}\/[A-Z]\/\d+)\b/i);
    const referenceNumber = rawRefMatch ? rawRefMatch[1].toUpperCase() : null;

    let title = $el
      .find(".block_header a, .block_header, h4, .bid_title, a")
      .first()
      .text()
      .replace(/\s+/g, " ")
      .trim();

    if (!title || (referenceNumber && title === referenceNumber)) {
      const altTitle = $el
        .find("[data-original-title], .col-md-4, .col-block p, strong")
        .map((__, node) => $(node).text().replace(/\s+/g, " ").trim())
        .get()
        .find((txt) => txt.length > 15 && txt !== referenceNumber);
      if (altTitle) title = altTitle;
    }

    if (
      title.length <= 12 ||
      /captcha|login|sign in|bidplus/i.test(title)
    ) {
      return;
    }

    const dedupKey = (referenceNumber ?? title).toLowerCase();
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);

    // Explicitly map GeM "Start Date:" and "End Date:" labels first (DD-MM-YYYY)
    const startLabelMatch = fullText.match(
      /Start\s*Date\s*[:\-]?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}(?:\s+\d{1,2}:\d{2}(?:\s*[AP]M)?)?)/i
    );
    const endLabelMatch = fullText.match(
      /End\s*Date\s*[:\-]?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}(?:\s+\d{1,2}:\d{2}(?:\s*[AP]M)?)?)/i
    );

    const labeledStart = startLabelMatch
      ? parseIndianPortalDate(startLabelMatch[1])
      : null;
    const labeledEnd = endLabelMatch
      ? parseIndianPortalDate(endLabelMatch[1])
      : null;

    const dates: string[] = [];
    const dateMatches = fullText.match(
      /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g
    );
    for (const dm of dateMatches ?? []) {
      const iso = parseIndianPortalDate(dm);
      if (iso) dates.push(iso);
    }

    const publishedDate = labeledStart ?? dates[0] ?? null;
    const submissionDeadline =
      labeledEnd ??
      (dates.length >= 2 ? dates[dates.length - 1] : null);

    const docs: OfficialDocument[] = [];
    $el.find("a").each((__, anchor) => {
      const href = $(anchor).attr("href");
      const url = resolveUrl(GEM_BIDS_URL, href);
      if (!url) return;
      if (/showbidDocument|download|\.pdf(\?|$)/i.test(url)) {
        const rawName =
          url.split("/").pop()?.split("?")[0] ||
          `${(referenceNumber ?? "GeM_Bid").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
        docs.push({
          id: `gem-doc-${docs.length + 1}`,
          title: "GeM Bid Document",
          type: "RFP",
          fileName: sanitizeFileName(rawName),
          fileSize: "GeM PDF",
          publishedDate,
          sourcePortalUrl: GEM_BIDS_URL,
          downloadUrl: url,
        });
      }
    });

    out.push({
      portal: "GeM",
      referenceNumber,
      title,
      department: "Government e-Marketplace Buyer",
      location: "India",
      state: "India",
      publishedDate,
      submissionDeadline,
      estimatedValueLakhs: null,
      emdAmountLakhs: null,
      sourceUrl: GEM_BIDS_URL,
      officialDocuments: docs,
    });
  });

  return out.slice(0, GEM_MAX_BIDS);
}

const PLAYWRIGHT_TARGETS: Record<
  Exclude<PortalConnectorId, "cppp">,
  PlaywrightTargetConfig
> = {
  becil: {
    id: "becil",
    portal: "BECIL",
    name: "BECIL Tenders & EOIs",
    url: "https://www.becil.com/tenders",
    waitSelector: "table tbody tr, table tr",
    cheerioFallback: becilConnector,
    parse: parseBecilHtml,
  },
  negd: {
    id: "negd",
    portal: "NeGD",
    name: "NeGD (Digital India / MeitY)",
    url: "https://negd.gov.in/tender-notice/",
    waitSelector: ".entry-content table tr, main table tr, article",
    cheerioFallback: negdConnector,
    parse: parseNegdHtml,
  },
  stpi: {
    id: "stpi",
    portal: "STPI",
    name: "STPI Tenders",
    url: "https://stpi.in/en/tenders",
    fallbackUrl: "https://stpi.in/en/main-tenders",
    waitSelector: "table tbody tr, .views-table tbody tr, .view-tenders",
    cheerioFallback: stpiConnector,
    parse: parseStpiHtml,
  },
  nicsi: {
    id: "nicsi",
    portal: "NICSI",
    name: "NICSI Active Tenders",
    url: "https://nicsi.nic.in/nicsi/active-tenders/",
    waitSelector: "table tbody tr, .tender-list li, .entry-content tr, .elementor-widget-container a[href$='.pdf']",
    cheerioFallback: nicsiConnector,
    parse: parseNicsiHtml,
  },
  meity: {
    id: "meity",
    portal: "MeitY",
    name: "MeitY Tenders",
    url: "https://www.meity.gov.in/tenders",
    waitSelector: "table tbody tr, .views-table tbody tr, main a[href$='.pdf']",
    cheerioFallback: meityConnector,
    parse: parseMeityHtml,
  },
  nielit: {
    id: "nielit",
    portal: "NIELIT",
    name: "NIELIT Tenders",
    url: "https://www.nielit.gov.in/tenders",
    waitSelector: "table tbody tr, .views-table tbody tr, main a[href$='.pdf']",
    cheerioFallback: nielitConnector,
    parse: parseNielitHtml,
  },
  dic: {
    id: "dic",
    portal: "DIC",
    name: "Digital India Corp (DIC)",
    url: "https://dic.gov.in/tenders/",
    waitSelector: ".entry-content table tr, .elementor-widget-container a[href$='.pdf'], article",
    cheerioFallback: dicConnector,
    parse: parseDicHtml,
  },
  cdac: {
    id: "cdac",
    portal: "C-DAC",
    name: "C-DAC Tenders",
    url: "https://www.cdac.in/index.aspx?id=tenders",
    waitSelector: "table tbody tr, .tender-list li, main a[href$='.pdf']",
    cheerioFallback: cdacConnector,
    parse: parseCdacHtml,
  },
  gem: {
    id: "gem",
    portal: "GeM",
    name: "GeM Public Bids",
    url: GEM_BIDS_URL,
    waitSelector: ".card, .bid-row, [id^='bid_']",
    cheerioFallback: gemConnector,
    parse: parseGemPlaywrightHtml,
  },
};

async function launchBrowserSafe(): Promise<Browser | null> {
  try {
    const pw = await import("playwright");
    return await pw.chromium.launch({ headless: true });
  } catch (err) {
    console.warn(
      "[hybrid-sync] Playwright unavailable; falling back to Cheerio HTTP connectors:",
      err instanceof Error ? err.message : "unknown"
    );
    return null;
  }
}

async function crawlGemPaginated(page: Page): Promise<NormalizedLiveTender[]> {
  const collected: NormalizedLiveTender[] = [];
  const seen = new Set<string>();

  for (let p = 0; p < GEM_MAX_PAGES; p++) {
    const html = await page.content();
    const pageItems = parseGemPlaywrightHtml(html);

    for (const item of pageItems) {
      const key = (item.referenceNumber ?? item.title).toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        collected.push(item);
      }
      if (collected.length >= GEM_MAX_BIDS) {
        return collected.slice(0, GEM_MAX_BIDS);
      }
    }

    if (pageItems.length === 0 || p === GEM_MAX_PAGES - 1) break;

    const nextBtn = page
      .locator(
        ".pagination .next:not(.disabled) a, a.page-link[rel='next'], #light-pagination a.next"
      )
      .first();
    const hasNext = (await nextBtn.count().catch(() => 0)) > 0;
    if (!hasNext) break;

    try {
      await Promise.all([
        nextBtn.click({ timeout: 5000 }),
        page
          .waitForLoadState("networkidle", { timeout: 8000 })
          .catch(() => {}),
      ]);
      await page.waitForTimeout(800);
    } catch {
      break;
    }
  }

  return collected.slice(0, GEM_MAX_BIDS);
}

async function crawlWithPlaywright(
  browser: Browser,
  target: PlaywrightTargetConfig
): Promise<ConnectorResult> {
  const syncedAt = new Date().toISOString();
  await validateAndResolveSafeUrl(target.url);

  const context = await browser.newContext({
    locale: "en-IN",
    extraHTTPHeaders: {
      "Accept-Language": "en-IN,en;q=0.9",
    },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(PORTAL_TIMEOUT_MS);

  try {
    const gotoTarget = async (urlToLoad: string) => {
      const resp = await page.goto(urlToLoad, {
        waitUntil: "domcontentloaded",
        timeout: PORTAL_TIMEOUT_MS,
      });
      await page
        .waitForSelector(target.waitSelector, { timeout: 8000 })
        .catch(() => {});
      await page
        .waitForLoadState("networkidle", { timeout: 6000 })
        .catch(() => {});
      return resp;
    };

    let response = await gotoTarget(target.url);
    let html = await page.content();
    const status = response?.status() ?? 0;

    if (detectCaptchaOrBotBlock(status, html)) {
      return {
        connectorId: target.id,
        portal: target.portal,
        name: target.name,
        sourceUrl: target.url,
        status: "captcha_protected",
        tenders: [],
        message: "CAPTCHA / Bot-Protected (Manual Upload or Feed API Supported)",
        syncedAt,
      };
    }

    let tenders =
      target.id === "gem"
        ? await crawlGemPaginated(page)
        : target.parse(html);

    // Retry once on bidplus.gem.gov.in if initial render yielded 0 bids
    if (target.id === "gem" && tenders.length === 0) {
      await page.waitForTimeout(1500);
      response = await gotoTarget(target.url);
      html = await page.content();
      if (!detectCaptchaOrBotBlock(response?.status() ?? 0, html)) {
        tenders = await crawlGemPaginated(page);
      }
    }

    if (tenders.length === 0 && target.fallbackUrl) {
      await validateAndResolveSafeUrl(target.fallbackUrl);
      await page.goto(target.fallbackUrl, {
        waitUntil: "domcontentloaded",
        timeout: PORTAL_TIMEOUT_MS,
      });
      await page
        .waitForSelector(target.waitSelector, { timeout: 8000 })
        .catch(() => {});
      await page
        .waitForLoadState("networkidle", { timeout: 6000 })
        .catch(() => {});
      html = await page.content();
      tenders = target.parse(html);
    }

    if (tenders.length === 0 && target.id !== "gem") {
      // Fall back gracefully to Cheerio connector if Playwright rendered 0 active rows
      const cheerioRes = await target.cheerioFallback.fetchTenders();
      if (cheerioRes.tenders.length > 0) {
        return cheerioRes;
      }
    }

    if (target.id === "gem" && tenders.length === 0) {
      return {
        connectorId: target.id,
        portal: target.portal,
        name: target.name,
        sourceUrl: target.url,
        status: "captcha_protected",
        tenders: [],
        message: "CAPTCHA / Bot-Protected (Manual Upload or Feed API Supported)",
        syncedAt,
      };
    }

    return {
      connectorId: target.id,
      portal: target.portal,
      name: target.name,
      sourceUrl: target.url,
      status: "synced",
      tenders,
      message:
        tenders.length > 0
          ? `Playwright synced ${tenders.length} live tender(s) from ${target.portal}.`
          : `Playwright reached ${target.portal}; 0 tender rows matched (empty page or markup change).`,
      syncedAt,
    };
  } catch (err) {
    if (target.id !== "gem") {
      try {
        const fallback = await target.cheerioFallback.fetchTenders();
        if (fallback.status === "synced" || fallback.tenders.length > 0) {
          return {
            ...fallback,
            message: `Cheerio fallback after Playwright error: ${fallback.message}`,
          };
        }
      } catch {
        // Fall through to report Playwright error
      }
    }

    const msg =
      err instanceof Error ? err.message : "Playwright portal crawl failed.";
    return {
      connectorId: target.id,
      portal: target.portal,
      name: target.name,
      sourceUrl: target.url,
      status: target.id === "gem" ? "captcha_protected" : "error",
      tenders: [],
      message:
        target.id === "gem"
          ? "CAPTCHA / Bot-Protected (Manual Upload or Feed API Supported)"
          : msg,
      syncedAt,
    };
  } finally {
    await context.close().catch(() => {});
  }
}

export async function runHybridPortalSync(
  selectedIds?: PortalConnectorId[] | null
): Promise<ConnectorResult[]> {
  if (syncInProgress) {
    throw new SyncInProgressError("Sync already in progress");
  }

  syncInProgress = true;
  let browser: Browser | null = null;

  try {
    const targetIds: PortalConnectorId[] =
      selectedIds && selectedIds.length > 0
        ? Array.from(new Set(selectedIds))
        : ALL_CONNECTORS.map((c) => c.id);

    // On Vercel serverless (10s Hobby timeout), skip Playwright completely and run
    // only fast Cheerio connectors in parallel with a strict 6-second timeout.
    if (process.env.VERCEL === "1") {
      const settled = await Promise.allSettled(
        targetIds.map(async (id) => {
          const connector = PORTAL_CONNECTORS[id];
          const timeoutPromise = new Promise<ConnectorResult>((resolve) =>
            setTimeout(
              () =>
                resolve({
                  connectorId: id,
                  portal: connector.portal,
                  name: connector.name,
                  sourceUrl: connector.sourceUrl,
                  status: id === "gem" || id === "cppp" ? "captcha_protected" : "error",
                  tenders: [],
                  message:
                    id === "gem" || id === "cppp"
                      ? "CAPTCHA / Bot-Protected (Synced via 24x7 GitHub Actions Playwright Worker)"
                      : "Portal timed out (>7.5s) on Vercel serverless; handled by background worker.",
                  syncedAt: new Date().toISOString(),
                }),
              VERCEL_FAST_TIMEOUT_MS
            )
          );
          return Promise.race([
            connector.fetchTenders(VERCEL_FAST_TIMEOUT_MS),
            timeoutPromise,
          ]);
        })
      );

      return settled.map((res, idx) => {
        const id = targetIds[idx];
        const connector = PORTAL_CONNECTORS[id];
        if (res.status === "fulfilled") return res.value;
        return {
          connectorId: id,
          portal: connector.portal,
          name: connector.name,
          sourceUrl: connector.sourceUrl,
          status: "error",
          tenders: [],
          message: "Cheerio portal fetch failed.",
          syncedAt: new Date().toISOString(),
        };
      });
    }

    const results = new Map<PortalConnectorId, ConnectorResult>();
    const playwrightQueue: PlaywrightTargetConfig[] = [];

    // 1. Run BECIL (fast Cheerio first) & CPPP (HTTP check) in parallel
    const fastJobs: Promise<void>[] = [];

    if (targetIds.includes("becil")) {
      fastJobs.push(
        becilConnector.fetchTenders().then((res) => {
          if (res.status === "synced" && res.tenders.length > 0) {
            results.set("becil", res);
          } else {
            // Queue BECIL for Playwright fallback if Cheerio returned 0 rows or failed
            playwrightQueue.push(PLAYWRIGHT_TARGETS.becil);
          }
        })
      );
    }

    if (targetIds.includes("cppp")) {
      fastJobs.push(
        cpppConnector.fetchTenders().then((res) => {
          results.set("cppp", res);
        })
      );
    }

    for (const id of targetIds) {
      if (id !== "becil" && id !== "cppp") {
        playwrightQueue.push(PLAYWRIGHT_TARGETS[id]);
      }
    }

    await Promise.allSettled(fastJobs);

    // 2. Crawl JS-rendered portals sequentially on a single shared Chromium instance
    if (playwrightQueue.length > 0) {
      browser = await launchBrowserSafe();
      if (!browser) {
        // Serverless / no-Chromium fallback: run fast Cheerio connectors
        await Promise.allSettled(
          playwrightQueue.map(async (target) => {
            const res = await target.cheerioFallback.fetchTenders();
            results.set(target.id, res);
          })
        );
      } else {
        for (const target of playwrightQueue) {
          const res = await crawlWithPlaywright(browser, target);
          results.set(target.id, res);
        }
      }
    }

    return targetIds.map(
      (id) =>
        results.get(id) ?? {
          connectorId: id,
          portal: PLAYWRIGHT_TARGETS[id as Exclude<PortalConnectorId, "cppp">]?.portal ?? "CPPP",
          name: id.toUpperCase(),
          sourceUrl:
            PLAYWRIGHT_TARGETS[id as Exclude<PortalConnectorId, "cppp">]?.url ??
            cpppConnector.sourceUrl,
          status: "error",
          tenders: [],
          message: "Portal connector skipped.",
          syncedAt: new Date().toISOString(),
        }
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    syncInProgress = false;
  }
}
