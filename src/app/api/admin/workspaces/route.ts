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
  alert_preferences?: {
    emailAlertsEnabled?: boolean;
    alertEmail?: string;
    lastAlertSentAt?: string | null;
  } | null;
  updated_at: string;
}

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "admin-workspaces-get", 30, 60_000);
  if (limited) return limited;

  const auth = await requireAdminUser();
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    console.error("[admin/workspaces] Database admin client is not configured.");
    return NextResponse.json(
      { error: "Database admin client is not configured." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  try {
    // Query user_workspaces; gracefully fall back if alert_preferences column is not yet migrated
    let workspacesData: WorkspaceRow[] | null = null;
    const primaryRes = await admin
      .from("user_workspaces")
      .select(
        "user_id, license_tier, company_profile, oem_profile, alert_preferences, updated_at"
      )
      .order("updated_at", { ascending: false });

    if (primaryRes.error) {
      console.error("[admin/workspaces] Primary user_workspaces query failed:", {
        code: primaryRes.error.code,
        message: primaryRes.error.message,
      });

      if (primaryRes.error.code === "42703") {
        const fallbackRes = await admin
          .from("user_workspaces")
          .select(
            "user_id, license_tier, company_profile, oem_profile, updated_at"
          )
          .order("updated_at", { ascending: false });

        if (fallbackRes.error) {
          console.error("[admin/workspaces] Fallback user_workspaces query failed:", {
            code: fallbackRes.error.code,
            message: fallbackRes.error.message,
          });
          return NextResponse.json(
            { error: "Failed to load workspaces." },
            { status: 500, headers: NO_STORE_HEADERS }
          );
        }
        workspacesData = (fallbackRes.data ?? []) as WorkspaceRow[];
      } else {
        return NextResponse.json(
          { error: "Failed to load workspaces." },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }
    } else {
      workspacesData = (primaryRes.data ?? []) as WorkspaceRow[];
    }

    // Non-fatal auth user lookup
    const emailMap = new Map<string, string>();
    try {
      const usersRes = await admin.auth.admin.listUsers({ perPage: 1000 });
      if (usersRes.error) {
        console.error("[admin/workspaces] auth.admin.listUsers failed:", {
          message: usersRes.error.message,
        });
      } else if (usersRes.data?.users) {
        for (const u of usersRes.data.users) {
          if (u.id && u.email) {
            emailMap.set(u.id, u.email);
          }
        }
      }
    } catch (authErr) {
      console.error("[admin/workspaces] auth.admin.listUsers threw:", {
        message: authErr instanceof Error ? authErr.message : String(authErr),
      });
    }

    // Non-fatal sync_logs lookup
    let latestSync: {
      portal: string;
      status: string;
      fetchedCount: number;
      syncedAt: string | null;
    } | null = null;
    try {
      const syncRes = await admin
        .from("sync_logs")
        .select(
          "connector_id, portal, status, fetched_count, new_count, updated_count, synced_at"
        )
        .order("synced_at", { ascending: false })
        .limit(1);

      if (syncRes.error) {
        console.error("[admin/workspaces] sync_logs query failed:", {
          code: syncRes.error.code,
          message: syncRes.error.message,
        });
      } else if (syncRes.data && syncRes.data.length > 0) {
        latestSync = {
          portal: String(syncRes.data[0].portal ?? ""),
          status: String(syncRes.data[0].status ?? ""),
          fetchedCount: Number(syncRes.data[0].fetched_count ?? 0),
          syncedAt: (syncRes.data[0].synced_at as string | null) ?? null,
        };
      }
    } catch (syncErr) {
      console.error("[admin/workspaces] sync_logs query threw:", {
        message: syncErr instanceof Error ? syncErr.message : String(syncErr),
      });
    }

    // Non-fatal sent_alerts count lookup
    let sentAlertsCount: number | null = null;
    try {
      const alertsRes = await admin
        .from("sent_alerts")
        .select("id", { count: "exact", head: true });
      if (alertsRes.error) {
        console.error("[admin/workspaces] sent_alerts count failed:", {
          code: alertsRes.error.code,
          message: alertsRes.error.message,
        });
      } else if (typeof alertsRes.count === "number") {
        sentAlertsCount = alertsRes.count;
      }
    } catch (alertsErr) {
      console.error("[admin/workspaces] sent_alerts count threw:", {
        message:
          alertsErr instanceof Error ? alertsErr.message : String(alertsErr),
      });
    }

    const tierCounts: Record<LicenseTier, number> = {
      startup: 0,
      si: 0,
      oem: 0,
      enterprise: 0,
    };

    const workspaces = workspacesData.map((row) => {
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
    });

    return NextResponse.json(
      {
        workspaces,
        summary: {
          totalWorkspaces: workspaces.length,
          tierCounts,
          latestSync,
          sentAlertsCount,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("[admin/workspaces] Unexpected GET error:", {
      message: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: "Failed to load admin workspace summary." },
      { status: 500, headers: NO_STORE_HEADERS }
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
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = PatchWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid userId or licenseTier." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    console.error("[admin/workspaces] Database admin client is not configured.");
    return NextResponse.json(
      { error: "Database admin client is not configured." },
      { status: 500, headers: NO_STORE_HEADERS }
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
      console.error("[admin/workspaces] PATCH update error:", {
        code: error?.code,
        message: error?.message,
      });
      return NextResponse.json(
        { error: "Failed to update workspace license tier." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        userId: data.user_id,
        licenseTier: normalizeLicenseTier(data.license_tier),
        updatedAt: data.updated_at,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("[admin/workspaces] Unexpected PATCH error:", {
      message: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: "Failed to update workspace license tier." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
