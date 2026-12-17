import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import { LicenseTier, normalizeLicenseTier } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const PatchWorkspaceSchema = z.object({
  userId: z.string().uuid(),
  licenseTier: z.enum(["startup", "si", "oem", "enterprise"]),
});

interface WorkspaceRow {
  user_id: string;
  license_tier: string;
  company_profile: { companyName?: string } | null;
  oem_profile: { legalName?: string } | null;
  alert_preferences: {
    emailAlertsEnabled?: boolean;
    alertEmail?: string;
    lastAlertSentAt?: string | null;
  } | null;
  updated_at: string;
}

export async function GET(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "admin-workspaces-get", 30, 60_000);
  if (limited) return limited;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Database admin client is not configured." },
      { status: 500 }
    );
  }

  try {
    const [workspacesRes, usersRes, syncRes, alertsRes] = await Promise.all([
      admin
        .from("user_workspaces")
        .select(
          "user_id, license_tier, company_profile, oem_profile, alert_preferences, updated_at"
        )
        .order("updated_at", { ascending: false }),
      admin.auth.admin.listUsers({ perPage: 1000 }),
      admin
        .from("sync_logs")
        .select("connector_id, portal, status, fetched_count, new_count, updated_count, synced_at")
        .order("synced_at", { ascending: false })
        .limit(10),
      admin.from("sent_alerts").select("id", { count: "exact", head: true }),
    ]);

    if (workspacesRes.error) {
      console.error("[/api/admin/workspaces GET] Query error:", workspacesRes.error.code);
      return NextResponse.json(
        { error: "Failed to load workspaces." },
        { status: 500 }
      );
    }

    const emailMap = new Map<string, string>();
    if (!usersRes.error && usersRes.data?.users) {
      for (const u of usersRes.data.users) {
        if (u.id && u.email) {
          emailMap.set(u.id, u.email);
        }
      }
    }

    const tierCounts: Record<LicenseTier, number> = {
      startup: 0,
      si: 0,
      oem: 0,
      enterprise: 0,
    };

    const workspaces = ((workspacesRes.data ?? []) as WorkspaceRow[]).map(
      (row) => {
        const tier = normalizeLicenseTier(row.license_tier);
        tierCounts[tier] += 1;
        return {
          userId: row.user_id,
          email: emailMap.get(row.user_id) ?? "Unknown",
          companyName:
            row.company_profile?.companyName ||
            row.oem_profile?.legalName ||
            "Not Configured",
          licenseTier: tier,
          emailAlertsEnabled: Boolean(row.alert_preferences?.emailAlertsEnabled),
          alertEmail: row.alert_preferences?.alertEmail || null,
          updatedAt: row.updated_at,
        };
      }
    );

    const latestSync =
      !syncRes.error && syncRes.data && syncRes.data.length > 0
        ? {
            portal: syncRes.data[0].portal as string,
            status: syncRes.data[0].status as string,
            fetchedCount: Number(syncRes.data[0].fetched_count ?? 0),
            syncedAt: syncRes.data[0].synced_at as string | null,
          }
        : null;

    const sentAlertsCount =
      !alertsRes.error && typeof alertsRes.count === "number"
        ? alertsRes.count
        : null;

    return NextResponse.json({
      workspaces,
      summary: {
        totalWorkspaces: workspaces.length,
        tierCounts,
        latestSync,
        sentAlertsCount,
      },
    });
  } catch (err) {
    console.error("[/api/admin/workspaces GET] Unexpected error:", err);
    return NextResponse.json(
      { error: "Failed to load admin workspace summary." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "admin-workspaces-patch", 30, 60_000);
  if (limited) return limited;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = PatchWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid userId or licenseTier." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Database admin client is not configured." },
      { status: 500 }
    );
  }

  try {
    const { data, error } = await admin
      .from("user_workspaces")
      .update({ license_tier: parsed.data.licenseTier })
      .eq("user_id", parsed.data.userId)
      .select("user_id, license_tier, updated_at")
      .single();

    if (error || !data) {
      console.error("[/api/admin/workspaces PATCH] Update error:", error?.code);
      return NextResponse.json(
        { error: "Failed to update workspace license tier." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      userId: data.user_id,
      licenseTier: normalizeLicenseTier(data.license_tier),
      updatedAt: data.updated_at,
    });
  } catch (err) {
    console.error("[/api/admin/workspaces PATCH] Unexpected error:", err);
    return NextResponse.json(
      { error: "Failed to update workspace license tier." },
      { status: 500 }
    );
  }
}
