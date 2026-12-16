"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Lock } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseBrowserConfigured } from "@/lib/supabase/config";
import { BrandLogo, BrandWordmark } from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseBrowserConfigured();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        router.push("/");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setInfoMsg(
            "Account created! Check your inbox for the verification link, then sign in."
          );
          setMode("signin");
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-center gap-2.5">
          <BrandLogo size={32} />
          <BrandWordmark subtitle="Procurement & Startup Intelligence" />
        </div>

        <Card className="p-6 space-y-5">
          <div>
            <h1 className="text-base font-semibold text-[#0F172A]">
              {mode === "signin"
                ? "Sign in to your workspace"
                : "Create your TenderIQ AI account"}
            </h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Sync your Company Profile, custom RFP analyses, and OEM catalog
              securely across devices.
            </p>
          </div>

          {!configured ? (
            <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#334155]">
              <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
                <Lock className="h-4 w-4 text-[#0F766E]" />
                Supabase Auth Not Configured Yet
              </div>
              <p className="leading-relaxed text-[#64748B]">
                Add{" "}
                <code className="font-mono text-[#0F172A]">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                and{" "}
                <code className="font-mono text-[#0F172A]">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>{" "}
                to enable cloud multi-tenant sign-in.
              </p>
              <Link
                href="/"
                className="inline-flex h-8 items-center justify-center rounded-md bg-[#0F766E] px-3 text-xs font-medium text-white hover:bg-[#115E59]"
              >
                Continue in Local Demo Mode
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="email"
                  className="text-xs font-medium text-[#334155]"
                >
                  Work Email
                </label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="mt-1"
                  placeholder="founder@company.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="text-xs font-medium text-[#334155]"
                >
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  className="mt-1"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div className="flex items-start gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] p-2.5 text-xs text-[#065F46]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === "signin" ? "Signing in..." : "Creating account..."}
                  </>
                ) : mode === "signin" ? (
                  "Sign In"
                ) : (
                  "Create Account"
                )}
              </Button>
            </form>
          )}

          {configured && (
            <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-xs text-[#64748B]">
              <button
                type="button"
                onClick={() => {
                  setMode((m) => (m === "signin" ? "signup" : "signin"));
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                className="font-medium text-[#0F766E] hover:underline cursor-pointer"
              >
                {mode === "signin"
                  ? "New to TenderIQ AI? Sign Up"
                  : "Already have an account? Sign In"}
              </button>
              <Link href="/" className="hover:text-[#0F172A]">
                Back to App
              </Link>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
