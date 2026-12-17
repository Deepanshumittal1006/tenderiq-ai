import { Suspense } from "react";
import Link from "next/link";
import { ShieldAlert, LogIn, ArrowLeft, Loader2 } from "lucide-react";
import { requireAdminUser } from "@/lib/supabase/admin-auth";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

async function AdminGate() {
  const configured = Boolean(getSupabasePublicConfig());

  if (!configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
        <Card className="w-full max-w-md p-6 text-center space-y-4">
          <BrandLogo size={32} className="mx-auto" />
          <h1 className="text-base font-semibold text-[#0F172A]">
            Admin Console Unavailable
          </h1>
          <p className="text-xs text-[#64748B]">
            Supabase authentication is not configured in this environment.
          </p>
          <Link href="/" className="inline-block">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  const auth = await requireAdminUser();

  if (!auth.ok) {
    if (auth.status === 401) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
          <Card className="w-full max-w-md p-6 text-center space-y-4">
            <BrandLogo size={32} className="mx-auto" />
            <h1 className="text-base font-semibold text-[#0F172A]">
              Sign In Required
            </h1>
            <p className="text-xs text-[#64748B]">
              Please sign in with an authorized administrator account to access
              the TenderIQ AI Admin Console.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <Link href="/login">
                <Button size="sm">
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Button>
              </Link>
              <Link href="/">
                <Button variant="outline" size="sm">
                  Back to Dashboard
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      );
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
        <Card className="w-full max-w-md p-6 text-center space-y-4">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-[#0F172A]">
            Access Denied
          </h1>
          <p className="text-xs text-[#64748B]">
            Your signed-in account does not have administrator privileges.
          </p>
          <Link href="/" className="inline-block">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return <AdminConsoleClient adminEmail={auth.user.email} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
          <Card className="w-full max-w-md p-6 text-center space-y-3">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#0F766E]" />
            <p className="text-xs text-[#64748B]">
              Verifying administrator session...
            </p>
          </Card>
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
