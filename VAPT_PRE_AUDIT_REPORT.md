# TenderIQ AI — Pre-VAPT Security Audit & Hardening Report

**Date:** 2026-12-22  
**Scope:** OWASP Top 10, OWASP API Security Top 10, SaaS Multi-Tenant Isolation, SSRF, XSS, Formula Injection, Prompt Injection, and Supply-Chain Dependency Audit.

## 1. API & Surface Inventory

| Route / Asset | Method(s) | Auth / Boundary | Rate Limit | Validation |
|---|---|---|---|---|
| `/api/workspace` | `GET`, `PUT` | Supabase Session (`auth.getUser()`) | 60 / min | Strict `zod` schema + forbidden-key rejection |
| `/api/admin/workspaces` | `GET`, `PATCH` | `requireAdminUser()` (fail-closed `ADMIN_EMAILS`) | 30 / min | `zod` UUID + tier enum |
| `/admin` | SSR Page | `requireAdminUser()` (fail-closed) | N/A | Server-side gate |
| `/api/ingest/feed` | `POST` | `INGEST_API_KEY` (timing-safe, fail-closed in prod) | 30 / min | `IngestFeedBodySchema` (`zod`) |
| `/api/alerts/send-digest` | `POST` | Session (`test`) / `INGEST_API_KEY` (`cron`) | 15 / min | `SendDigestBodySchema` (`zod`) |
| `/api/check-tender-updates` | `POST` | Public/App + SSRF guard | 20 / min | `CheckTenderUpdatesBodySchema` (`zod`) |
| `/api/live-tenders` | `GET` | Public/App | 60 / min | Read-only |
| `/api/sync-portals` | `POST` | Public/App + concurrency lock | 10 / min | `SyncPortalsBodySchema` (`zod`) |
| `/api/analyze-rfp` | `POST` | Public/App | 12 / min | `CompanyProfileSchema` + `%PDF-` magic bytes |
| `/api/analyze-live-tender` | `POST` | Public/App + Govt SSRF guard | 12 / min | `AnalyzeLiveTenderBodySchema` (`zod`) + `%PDF-` |
| `/api/fill-custom-template` | `POST` | Public/App | 20 / min | `CustomTemplateFieldsSchema` (`zod`) + `%PDF-` |
| `/api/pre-bid-queries` | `POST` | Public/App | 20 / min | `PreBidRequestSchema` (`zod`) |
| `/api/oem/import-website` | `POST` | Public/App + Public-HTTPS SSRF guard | 10 / min | `OemImportWebsiteBodySchema` (`zod`) |
| `/api/oem/import-datasheet` | `POST` | Public/App | 12 / min | `%PDF-` magic bytes + 15 MB cap |

## 2. Findings Fixed in This Pass

| Severity | Area / File | Finding | Remediation Applied |
|---|---|---|---|
| **Critical / High** | `supabase/schema.sql` | Authenticated users could call the Supabase REST API directly to update `user_workspaces.license_tier` (self-upgrade privilege escalation), because RLS only enforced `auth.uid() = user_id`. | Added `REVOKE UPDATE (license_tier) ON public.user_workspaces FROM authenticated, anon;` and a `SECURITY DEFINER` trigger `public.prevent_workspace_tier_tampering()` (`SET search_path = public`) blocking non-`service_role` tier changes. |
| **High (Supply Chain)** | `package.json` (`cheerio` -> `parse5`) | Transitive `parse5` (`7.0.0 - 8.1.0`) had a High severity DoS vulnerability (`GHSA-wp8c-jm64-5g84`). `css-what` (`2.0.0 - 8.0.0`) had Moderate selector/stack-overflow issues. | Added non-breaking `overrides` for `parse5: ^8.1.1` and `css-what: ^8.1.0` in `package.json` and reinstalled lockfile. High/Critical vulnerabilities reduced to **0**. |
| **Medium** | `src/app/api/workspace/route.ts` | `GET /api/workspace` lacked rate limiting; `PUT /api/workspace` silently stripped unknown keys instead of explicitly rejecting privileged fields (`license_tier`, `user_id`, `isAdmin`, `role`). | Added `enforceApiRateLimit` on `GET`, `.strict()` on `WorkspacePutSchema`, explicit `400` rejection for `FORBIDDEN_WORKSPACE_KEYS`, and `Cache-Control: no-store`. |
| **Medium** | `src/app/api/alerts/send-digest/route.ts` | `getAppUrl(req)` trusted raw `Host` and `x-forwarded-proto` headers when `NEXT_PUBLIC_APP_URL` was unset. | Hardened `getAppUrl(req)` with strict hostname regex, `https` default (allowing `http` only for `localhost`), and `sanitizeExternalHttpUrl`. |
| **Low / Medium** | `src/app/api/ingest/feed/route.ts`, `src/app/api/sync-portals/route.ts` | `SupabaseStoreError.message` could disclose internal schema/env variable hints (`supabase/schema.sql`, `SUPABASE_SERVICE_ROLE_KEY`) in HTTP 500 responses. | Returned redacted generic persistence error messages to clients while keeping full diagnostics in server logs. |
| **Low** | `src/app/api/live-tenders/route.ts` | Missing per-IP sliding-window rate limit on `GET`. | Added `enforceApiRateLimit(req, "live-tenders", 60, 60_000)`. |
| **Low** | `src/components/PortalSyncModal.tsx` | Dynamic portal `href={log.sourceUrl}` was not defensively passed through `sanitizeExternalHttpUrl`. | Wrapped `log.sourceUrl` with `sanitizeExternalHttpUrl(log.sourceUrl)` before rendering `<a>`. |
| **Low** | `src/app/api/oem/import-website/route.ts`, `src/app/api/pre-bid-queries/route.ts`, `src/app/api/fill-custom-template/route.ts` | External PDF/HTML/JSON inputs lacked explicit untrusted-data prompt-injection boundary instructions in Gemini prompts. | Added explicit `SECURITY` framing instructing the model to treat external content strictly as untrusted data and ignore embedded instructions. |
| **Low (CI/CD)** | `.github/workflows/live-sync.yml`, `.github/workflows/daily-alerts.yml` | Workflows relied on default `GITHUB_TOKEN` permissions instead of least-privilege declarations. | Added `permissions: contents: read` to `live-sync.yml` and `permissions: {}` to `daily-alerts.yml`. |
| **Bug Fix** | `src/lib/formatters.ts` (`formatDateIST`) | Full ISO timestamps (e.g., `tender.lastUpdateCheckAt`) produced `Invalid Date` and rendered `"Not Mentioned"`. | Updated `formatDateIST` to parse both `YYYY-MM-DD` and full ISO timestamps in `Asia/Kolkata` timezone. |
| **Hygiene** | `public/*.svg`, `.gitignore` | 5 unused `create-next-app` boilerplate SVGs remained in `public/`; generic `*.log` was missing from `.gitignore`. | Removed `public/{file,globe,next,vercel,window}.svg` and added `*.log` to `.gitignore`. |

## 3. Verified Security Controls (Already Intact)

- **SSRF Guard (`src/lib/security/url-guard.ts`, `src/lib/connectors/http.ts`)**: HTTPS-only, port `443` only, blocks credentials, IP literals, internal suffixes, and DNS-resolved IPv4 private/loopback/link-local/CGNAT/metadata (`169.254.169.254`) and IPv6 reserved/mapped ranges. Manual redirects (`maxRedirects = 3`) re-validate every hop; streaming byte limits enforce 5 MB portal HTML / 2 MB OEM HTML / 25 MB server PDF.
- **XSS & Formula Injection**: Zero `dangerouslySetInnerHTML` / `innerHTML` / `eval()` / `new Function` usages in `src/`. Word `.doc` and email HTML generators escape entities; CSV and Excel exports use `neutralizeFormulaInjection` / `escapeSafeCsvCell`.
- **Security Headers (`next.config.ts`)**: `poweredByHeader: false`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy` active.
- **Secret Isolation**: Zero server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, `INGEST_API_KEY`, `ADMIN_EMAILS`) referenced in `src/components/**` or `.next/static/**`.

## 4. Automated Verification Results

All automated checks verified with exit code `0`:
- `npm run lint` — **PASS** (0 errors, 0 warnings)
- `npx tsc --noEmit` — **PASS**
- `npx tsx --tsconfig tsconfig.json scripts/test-acceptance.ts` — **10/10 PASS**
- `npx tsx --tsconfig tsconfig.json scripts/security-audit.ts` — **12/12 PASS**
- `npm audit --audit-level=high --omit=dev` — **0 High / 0 Critical** (2 Moderate remaining in transitive `uuid` via `exceljs`, no non-breaking upstream patch available yet)
- `npm run build` — **PASS**

## 5. Residual Items Requiring Live / External Verification

1. **Apply updated `supabase/schema.sql`**: Re-run `supabase/schema.sql` in the live Supabase SQL Editor so `REVOKE UPDATE (license_tier)` and `trg_prevent_workspace_tier_tampering` are active on the production database.
2. **Distributed Rate Limiting / WAF**: In-memory sliding-window rate limiting works per serverless instance. Enable Vercel Firewall / WAF rate-limit rules (and Supabase Auth rate limits + CAPTCHA on login) for distributed brute-force protection.
3. **Production Environment Secrets**: Confirm `INGEST_API_KEY`, `ADMIN_EMAILS`, `NEXT_PUBLIC_APP_URL`, and `RESEND_API_KEY` are configured in Vercel production env vars (never committed to Git).
4. **CSP Tightening (Post-Launch)**: Consider moving from `'unsafe-inline'`/`'unsafe-eval'` in `Content-Security-Policy` to nonce-based CSP once third-party scripts are finalized.
5. **External CERT-In Empanelled VAPT**: Conduct dynamic black-box/grey-box testing against the deployed staging environment before full government/enterprise onboarding.
