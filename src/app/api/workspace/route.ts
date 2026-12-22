import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { normalizeLicenseTier } from "@/lib/supabase/config";
import { isAdminEmail } from "@/lib/supabase/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

const FORBIDDEN_WORKSPACE_KEYS = new Set([
  "license_tier",
  "licenseTier",
  "user_id",
  "userId",
  "isAdmin",
  "is_admin",
  "role",
]);

const WorkspacePutSchema = z
  .object({
    companyProfile: z.record(z.string(), z.unknown()).optional(),
    oemProfile: z.record(z.string(), z.unknown()).optional(),
    customTenders: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
    trackedIds: z.array(z.string().max(120)).max(500).optional(),
    customTemplate: z.record(z.string(), z.unknown()).optional(),
    mafRequests: z.array(z.record(z.string(), z.unknown())).max(200).optional(),
    alertPreferences: z
      .object({
        emailAlertsEnabled: z.boolean(),
        alertEmail: z.string().trim().max(254),
        frequency: z.enum(["daily", "immediate"]),
        includeCorrigenda: z.boolean(),
        minMatchOnly: z.boolean(),
        lastAlertSentAt: z.string().max(64).nullable(),
      })
      .strict()
      .optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "workspace-get", 60, 60_000);
  if (limited) return limited;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        configured: false,
        user: null,
        workspace: null,
      },
      { headers: NO_STORE_HEADERS }
    );
  }

  try {
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { configured: true, user: null, error: "Authentication required." },
        { status: 401 }
      );
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("user_workspaces")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr) {
      console.error("[/api/workspace GET] Query error:", fetchErr.message);
      return NextResponse.json(
        { error: "Failed to load user workspace." },
        { status: 500 }
      );
    }

    let workspace = existing;
    if (!workspace) {
      const { data: inserted, error: insertErr } = await supabase
        .from("user_workspaces")
        .upsert(
          { user_id: user.id, license_tier: "enterprise" },
          { onConflict: "user_id" }
        )
        .select("*")
        .single();

      if (insertErr) {
        console.error("[/api/workspace GET] Init error:", insertErr.message);
        return NextResponse.json(
          { error: "Failed to initialize user workspace." },
          { status: 500 }
        );
      }
      workspace = inserted;
    }

    return NextResponse.json({
      configured: true,
      user: { id: user.id, email: user.email ?? null },
      isAdmin: isAdminEmail(user.email),
      workspace: {
        licenseTier: normalizeLicenseTier(workspace.license_tier),
        companyProfile: workspace.company_profile ?? null,
        oemProfile: workspace.oem_profile ?? null,
        customTenders: Array.isArray(workspace.custom_tenders)
          ? workspace.custom_tenders
          : null,
        trackedIds: Array.isArray(workspace.tracked_ids)
          ? workspace.tracked_ids
          : null,
        customTemplate: workspace.custom_template ?? null,
        mafRequests: Array.isArray(workspace.maf_requests)
          ? workspace.maf_requests
          : null,
        alertPreferences: workspace.alert_preferences ?? null,
      },
    });
  } catch (err) {
    console.error("[/api/workspace GET] Error:", err);
    return NextResponse.json(
      { error: "Unexpected error reading workspace." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "workspace-put", 60, 60_000);
  if (limited) return limited;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase workspace persistence is not configured." },
      { status: 503 }
    );
  }

  try {
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)) {
      const attemptedForbidden = Object.keys(
        rawBody as Record<string, unknown>
      ).filter((k) => FORBIDDEN_WORKSPACE_KEYS.has(k));
      if (attemptedForbidden.length > 0) {
        return NextResponse.json(
          { error: "Restricted workspace fields cannot be modified by clients." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    const parsed = WorkspacePutSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid workspace payload." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const p = parsed.data;
    const updateFields: Record<string, unknown> = {
      user_id: user.id,
    };
    if (p.companyProfile !== undefined) updateFields.company_profile = p.companyProfile;
    if (p.oemProfile !== undefined) updateFields.oem_profile = p.oemProfile;
    if (p.customTenders !== undefined) updateFields.custom_tenders = p.customTenders;
    if (p.trackedIds !== undefined) updateFields.tracked_ids = p.trackedIds;
    if (p.customTemplate !== undefined) updateFields.custom_template = p.customTemplate;
    if (p.mafRequests !== undefined) updateFields.maf_requests = p.mafRequests;
    if (p.alertPreferences !== undefined) {
      updateFields.alert_preferences = p.alertPreferences;
    }

    const { error: upsertErr } = await supabase
      .from("user_workspaces")
      .upsert(updateFields, { onConflict: "user_id" });

    if (upsertErr) {
      console.error("[/api/workspace PUT] Error:", upsertErr.message);
      return NextResponse.json(
        { error: "Failed to save workspace." },
        { status: 500 }
      );
    }

    return NextResponse.json({ saved: true }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error("[/api/workspace PUT] Error:", err);
    return NextResponse.json(
      { error: "Unexpected error saving workspace." },
      { status: 500 }
    );
  }
}
