import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { MOCK_TENDERS } from "@/data/mock-tenders";
import { DEFAULT_STARTUP_PROFILE } from "@/data/presets";
import {
  buildDigestEmailHtml,
  rankAlertMatches,
} from "@/lib/alerts/email-digest";
import { authorizeIngestRequest } from "@/lib/security/auth";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import { jsonTenderStore } from "@/lib/storage/tender-store";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { AlertPreferences, CompanyProfile } from "@/types/tender";

const SendDigestBodySchema = z
  .object({
    mode: z.enum(["cron", "test"]).optional(),
    alertEmail: z.string().trim().email().max(254).optional(),
    companyProfile: z.record(z.string(), z.unknown()).optional(),
    alertPreferences: z
      .object({
        emailAlertsEnabled: z.boolean().optional(),
        alertEmail: z.string().trim().max(254).optional(),
        frequency: z.enum(["daily", "immediate"]).optional(),
        includeCorrigenda: z.boolean().optional(),
        minMatchOnly: z.boolean().optional(),
      })
      .optional(),
  })
  .optional();

function getAppUrl(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const safeConfigured = sanitizeExternalHttpUrl(configured);
  if (safeConfigured) return safeConfigured;

  const host = req.headers.get("host")?.trim();
  if (host && /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host)) {
    const rawProto = req.headers.get("x-forwarded-proto")?.trim();
    const proto =
      rawProto === "http" && host.startsWith("localhost") ? "http" : "https";
    const candidate = `${proto}://${host}`;
    const safeCandidate = sanitizeExternalHttpUrl(candidate);
    if (safeCandidate) return safeCandidate;
  }

  return "https://tenderiq-ai.vercel.app";
}

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "alerts-send-digest", 15, 60_000);
  if (limited) return limited;

  let body: z.infer<typeof SendDigestBodySchema> = {};
  const rawText = (await req.text()).trim();
  if (rawText.length > 0) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    const check = SendDigestBodySchema.safeParse(parsedJson);
    if (!check.success) {
      return NextResponse.json(
        { error: "Invalid alert digest payload." },
        { status: 400 }
      );
    }
    body = check.data ?? {};
  }

  const mode = body?.mode ?? "cron";
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.ALERT_FROM_EMAIL?.trim() ||
    "TenderIQ AI <alerts@resend.dev>";
  const appUrl = getAppUrl(req);

  // Path 1: Self-only Test Alert from UI
  if (mode === "test") {
    const supabase = await createSupabaseServerClient();
    let userId = "local-demo";
    let userEmail: string | null = null;
    let workspaceProfile: CompanyProfile | null = null;

    if (supabase) {
      const {
        data: { user },
        error: authErr,
      } = await supabase.auth.getUser();
      if (authErr || !user) {
        return NextResponse.json(
          { error: "Please sign in before sending a test alert email." },
          { status: 401 }
        );
      }
      userId = user.id;
      userEmail = user.email ?? null;

      const { data: ws } = await supabase
        .from("user_workspaces")
        .select("company_profile")
        .eq("user_id", user.id)
        .maybeSingle();
      if (ws?.company_profile && typeof ws.company_profile === "object") {
        workspaceProfile = ws.company_profile as CompanyProfile;
      }
    }

    const recipient = body?.alertEmail?.trim() || userEmail;
    if (!recipient) {
      return NextResponse.json(
        { error: "Enter a valid recipient email address first." },
        { status: 400 }
      );
    }

    if (!resendApiKey) {
      return NextResponse.json({
        ok: false,
        configured: false,
        sentCount: 0,
        message:
          "RESEND_API_KEY is not configured yet. Add RESEND_API_KEY (and optional ALERT_FROM_EMAIL) in Vercel / .env.local to send real emails.",
      });
    }

    const profile =
      workspaceProfile ??
      (body?.companyProfile as CompanyProfile | undefined) ??
      DEFAULT_STARTUP_PROFILE;

    const liveTenders = await jsonTenderStore.getLiveTenders();
    const pool = liveTenders.length > 0 ? liveTenders : MOCK_TENDERS;
    const matches = rankAlertMatches(pool, profile, {
      includeCorrigenda: body?.alertPreferences?.includeCorrigenda ?? true,
      minMatchOnly: body?.alertPreferences?.minMatchOnly ?? true,
      lastAlertSentAt: null,
    });

    const html = buildDigestEmailHtml({
      companyName: profile.companyName,
      matches: matches.slice(0, 5),
      appUrl,
      isTest: true,
    });

    const resend = new Resend(resendApiKey);
    const { error: sendErr } = await resend.emails.send({
      from: fromEmail,
      to: [recipient],
      subject: `[Test] TenderIQ AI Digest: ${matches.length} Matched Govt Tender(s)`,
      html,
    });

    if (sendErr) {
      console.error(`[/api/alerts/send-digest] Test send failed for ${userId}:`, sendErr);
      return NextResponse.json(
        { error: "Resend failed to send test alert. Verify your Resend API key & sender domain." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      sentCount: 1,
      message: `Test digest sent to ${recipient} (${Math.min(5, matches.length)} tender(s) previewed).`,
    });
  }

  // Path 2: Scheduled Daily / Cron Digest (protected by timing-safe INGEST_API_KEY)
  const providedKey =
    req.headers.get("x-api-key")?.trim() ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();

  const authCheck = authorizeIngestRequest({
    providedKey,
    expectedKey: process.env.INGEST_API_KEY,
    nodeEnv: process.env.NODE_ENV,
  });
  if (!authCheck.ok) {
    return NextResponse.json(
      { error: authCheck.error },
      { status: authCheck.status }
    );
  }

  if (!resendApiKey) {
    return NextResponse.json({
      ok: false,
      configured: false,
      sentCount: 0,
      message:
        "RESEND_API_KEY is not configured yet. Add RESEND_API_KEY in environment secrets to enable daily digest emails.",
    });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({
      ok: false,
      configured: false,
      sentCount: 0,
      message:
        "Supabase admin credentials not configured; skipped multi-tenant daily alert digest.",
    });
  }

  const { data: workspaces, error: wsErr } = await admin
    .from("user_workspaces")
    .select("user_id, company_profile, alert_preferences");

  if (wsErr) {
    console.error("[/api/alerts/send-digest] Workspace query error:", wsErr.message);
    return NextResponse.json(
      { error: "Failed to read subscribed workspaces." },
      { status: 500 }
    );
  }

  const liveTenders = await jsonTenderStore.getLiveTenders();
  if (liveTenders.length === 0) {
    return NextResponse.json({
      ok: true,
      configured: true,
      sentCount: 0,
      message: "No live synced tenders available for digest.",
    });
  }

  const resend = new Resend(resendApiKey);
  const nowIso = new Date().toISOString();
  let sentCount = 0;

  for (const row of workspaces ?? []) {
    const ws = row as {
      user_id: string;
      company_profile?: CompanyProfile | null;
      alert_preferences?: Partial<AlertPreferences> | null;
    };

    const prefs = ws.alert_preferences;
    if (!prefs?.emailAlertsEnabled || !prefs.alertEmail?.trim()) continue;
    const emailCheck = z.string().email().safeParse(prefs.alertEmail.trim());
    if (!emailCheck.success) continue;

    const profile = ws.company_profile ?? DEFAULT_STARTUP_PROFILE;
    const candidates = rankAlertMatches(liveTenders, profile, {
      includeCorrigenda: prefs.includeCorrigenda ?? true,
      minMatchOnly: prefs.minMatchOnly ?? true,
      lastAlertSentAt: prefs.lastAlertSentAt ?? null,
    });

    if (candidates.length === 0) continue;

    // Deduplicate via sent_alerts table
    const { data: alreadySent } = await admin
      .from("sent_alerts")
      .select("tender_id, alert_fingerprint")
      .eq("user_id", ws.user_id);

    const sentSet = new Set(
      (alreadySent ?? []).map(
        (s) =>
          `${(s as { tender_id: string; alert_fingerprint: string }).tender_id}::${(s as { alert_fingerprint: string }).alert_fingerprint}`
      )
    );

    const unsent = candidates.filter(
      (c) => !sentSet.has(`${c.tender.id}::${c.fingerprint}`)
    );
    if (unsent.length === 0) continue;

    const html = buildDigestEmailHtml({
      companyName: profile.companyName,
      matches: unsent,
      appUrl,
    });

    const { error: sendErr } = await resend.emails.send({
      from: fromEmail,
      to: [emailCheck.data],
      subject: `TenderIQ AI Daily Alert: ${unsent.length} Matched Govt Tender(s)`,
      html,
    });

    if (sendErr) {
      console.error(
        `[/api/alerts/send-digest] Send failed for user ${ws.user_id}:`,
        sendErr
      );
      continue;
    }

    sentCount += 1;

    // Record sent_alerts & update lastAlertSentAt
    const sentRows = unsent.slice(0, 50).map((c) => ({
      id: `${ws.user_id}:${c.tender.id}:${c.fingerprint}`.slice(0, 180),
      user_id: ws.user_id,
      tender_id: c.tender.id,
      alert_fingerprint: c.fingerprint,
      sent_at: nowIso,
    }));

    await admin
      .from("sent_alerts")
      .upsert(sentRows, { onConflict: "user_id,tender_id,alert_fingerprint" });

    await admin
      .from("user_workspaces")
      .update({
        alert_preferences: {
          ...prefs,
          lastAlertSentAt: nowIso,
        },
      })
      .eq("user_id", ws.user_id);
  }

  return NextResponse.json({
    ok: true,
    configured: true,
    sentCount,
    message: `Daily digest cycle complete: sent ${sentCount} email(s).`,
  });
}
