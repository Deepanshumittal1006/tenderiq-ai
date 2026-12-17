import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const admins = getAdminEmails();
  if (admins.length === 0) return false; // Fail closed when ADMIN_EMAILS is unset
  return admins.includes(email.trim().toLowerCase());
}

export type AdminAuthResult =
  | { ok: true; user: { id: string; email: string } }
  | { ok: false; status: 401 | 403; error: string; response: NextResponse };

export async function requireAdminUser(): Promise<AdminAuthResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required.",
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return {
        ok: false,
        status: 401,
        error: "Authentication required.",
        response: NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        ),
      };
    }

    if (!isAdminEmail(user.email)) {
      return {
        ok: false,
        status: 403,
        error: "Access denied. Admin privileges required.",
        response: NextResponse.json(
          { error: "Access denied. Admin privileges required." },
          { status: 403 }
        ),
      };
    }

    return {
      ok: true,
      user: {
        id: user.id,
        email: user.email ?? "",
      },
    };
  } catch {
    return {
      ok: false,
      status: 401,
      error: "Authentication verification failed.",
      response: NextResponse.json(
        { error: "Authentication verification failed." },
        { status: 401 }
      ),
    };
  }
}
