import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import nextConfig from "../next.config";
import { parseIndianPortalDate } from "../src/lib/connectors/date-parser";
import { resolveUrl } from "../src/lib/connectors/http";
import { buildWordCompatibleHtml } from "../src/lib/doc-generator";
import { authorizeIngestRequest, timingSafeTokenEqual } from "../src/lib/security/auth";
import { isAdminEmail } from "../src/lib/supabase/admin-auth";
import {
  escapeSafeCsvCell,
  neutralizeFormulaInjection,
} from "../src/lib/security/csv-sanitize";
import { checkSlidingWindowRateLimit } from "../src/lib/security/rate-limit";
import { sanitizeExternalHttpUrl } from "../src/lib/security/safe-url";
import {
  isAllowedGovtHost,
  isAllowedPublicHostname,
  isBlockedIpAddress,
  validateAndResolvePublicHttpsUrl,
  validateAndResolveSafeUrl,
} from "../src/lib/security/url-guard";
import {
  MAX_OEM_DATASHEET_BYTES,
  OemImportWebsiteBodySchema,
  sanitizeFileName,
  validateUploadedPdfBuffer,
} from "../src/lib/security/validation";

async function run() {
  let passed = 0;

  // 1. SSRF URL & IP Guard
  const blockedUrls = [
    "http://127.0.0.1/rfp.pdf",
    "http://169.254.169.254/latest/meta-data/",
    "https://10.0.0.1/internal.pdf",
    "https://192.168.1.50/admin.pdf",
    "https://evil.example.com/rfp.pdf",
    "http://www.becil.com/tenders.pdf", // Non-HTTPS blocked
    "ftp://www.becil.com/tenders.pdf",
    "https://user:pass@www.becil.com/tenders.pdf",
  ];
  for (const url of blockedUrls) {
    await assert.rejects(
      () => validateAndResolveSafeUrl(url, { skipDns: true }),
      `SSRF guard must block ${url}`
    );
  }

  const blockedIps = [
    "127.0.0.1",
    "10.0.0.5",
    "172.16.5.4",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "::1",
    "fc00::1",
    "fd12::1",
    "fe80::1",
    "::ffff:127.0.0.1",
  ];
  for (const ip of blockedIps) {
    assert.equal(
      isBlockedIpAddress(ip),
      true,
      `IP guard must block private/loopback IP ${ip}`
    );
  }
  assert.equal(isBlockedIpAddress("8.8.8.8"), false);

  const allowedUrls = [
    "https://www.becil.com/sites/default/files/tender.pdf",
    "https://negd.gov.in/wp-content/uploads/notice.pdf",
    "https://stpi.in/sites/default/files/rfp.pdf",
    "https://nicsi.nic.in/tenders/bid.pdf",
    "https://bidplus.gem.gov.in/showbidDocument/12345",
  ];
  for (const url of allowedUrls) {
    const parsed = await validateAndResolveSafeUrl(url, { skipDns: true });
    assert.equal(isAllowedGovtHost(parsed.hostname), true);
  }
  passed++;
  console.log("PASS [1/12]: SSRF URL allowlist & private/loopback IP blocking");

  // 2. PDF Magic Bytes & Filename Sanitization
  const spoofedPdf = validateUploadedPdfBuffer({
    fileName: "../../evil.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("<script>alert('xss')</script>"),
  });
  assert.equal(spoofedPdf.valid, false);

  const zipAsPdf = validateUploadedPdfBuffer({
    fileName: "fake.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("PK\x03\x04fakezip"),
  });
  assert.equal(zipAsPdf.valid, false);

  const oversizedPdf = validateUploadedPdfBuffer({
    fileName: "big.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n..."),
    maxBytes: 5,
  });
  assert.equal(oversizedPdf.valid, false);

  const validPdf = validateUploadedPdfBuffer({
    fileName: "../folder/RFP Document (2026).pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
  });
  assert.equal(validPdf.valid, true);
  assert.equal(
    sanitizeFileName("../../weird\\path/my rfp?.pdf"),
    "my_rfp_.pdf"
  );
  passed++;
  console.log("PASS [2/12]: PDF %PDF- magic-byte check, size cap & filename sanitization");

  // 3. CSV & Excel Formula Injection Prevention
  assert.equal(
    neutralizeFormulaInjection("=CMD|'/C calc'!A0"),
    "'=CMD|'/C calc'!A0"
  );
  assert.equal(neutralizeFormulaInjection("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(neutralizeFormulaInjection("-2+3"), "'-2+3");
  assert.equal(neutralizeFormulaInjection("@SUM(1,2)"), "'@SUM(1,2)");
  assert.equal(neutralizeFormulaInjection("\t=1+1"), "'\t=1+1");
  assert.equal(neutralizeFormulaInjection("₹1.85 Cr"), "₹1.85 Cr");
  assert.equal(
    escapeSafeCsvCell('=HYPERLINK("http://evil.test","click")'),
    `"'=HYPERLINK(""http://evil.test"",""click"")"`
  );
  passed++;
  console.log("PASS [3/12]: CSV/Excel formula injection neutralization");

  // 4. Sliding-Window Rate Limiter
  const key = `audit-rate-${Date.now()}`;
  const t0 = 1_000_000;
  assert.equal(checkSlidingWindowRateLimit(key, 3, 60_000, t0).allowed, true);
  assert.equal(checkSlidingWindowRateLimit(key, 3, 60_000, t0 + 10).allowed, true);
  assert.equal(checkSlidingWindowRateLimit(key, 3, 60_000, t0 + 20).allowed, true);
  const blocked = checkSlidingWindowRateLimit(key, 3, 60_000, t0 + 30);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
  // Window expiry resets allowance
  assert.equal(
    checkSlidingWindowRateLimit(key, 3, 60_000, t0 + 61_000).allowed,
    true
  );
  passed++;
  console.log("PASS [4/12]: Sliding-window rate limiter triggers 429 & Retry-After");

  // 5. Timing-Safe Auth & Fail-Closed Production Check
  assert.equal(timingSafeTokenEqual("secret-token-123", "secret-token-123"), true);
  assert.equal(timingSafeTokenEqual("secret-token-124", "secret-token-123"), false);
  assert.equal(timingSafeTokenEqual("short", "secret-token-123"), false);
  assert.equal(
    authorizeIngestRequest({
      providedKey: undefined,
      expectedKey: undefined,
      nodeEnv: "production",
    }).ok,
    false
  );
  assert.equal(
    authorizeIngestRequest({
      providedKey: "wrong",
      expectedKey: "super-secret",
      nodeEnv: "production",
    }).ok,
    false
  );
  assert.equal(
    authorizeIngestRequest({
      providedKey: "super-secret",
      expectedKey: "super-secret",
      nodeEnv: "production",
    }).ok,
    true
  );
  passed++;
  console.log("PASS [5/12]: Timing-safe auth & production fail-closed check");

  // 6. Next.js Security Headers Config
  assert.equal(nextConfig.poweredByHeader, false);
  const headerRules = await nextConfig.headers?.();
  assert.ok(headerRules && headerRules.length > 0);
  const keys = new Set(headerRules[0].headers.map((h) => h.key));
  for (const required of [
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Strict-Transport-Security",
    "Content-Security-Policy",
  ]) {
    assert.ok(keys.has(required), `Missing security header: ${required}`);
  }
  passed++;
  console.log("PASS [6/12]: Next.js security headers & poweredByHeader=false");

  // 7. OEM Public-HTTPS SSRF Guard & Datasheet Validation
  assert.equal(isAllowedPublicHostname("localhost"), false);
  assert.equal(isAllowedPublicHostname("printer.local"), false);
  assert.equal(isAllowedPublicHostname("intranet.internal"), false);
  assert.equal(isAllowedPublicHostname("169.254.169.254"), false);
  assert.equal(isAllowedPublicHostname("www.fortinet.com"), true);

  const blockedOemUrls = [
    "http://www.fortinet.com/products",
    "https://localhost/api",
    "https://127.0.0.1/specs",
    "https://169.254.169.254/latest/meta-data/",
    "https://10.0.0.5/products",
    "https://192.168.1.1/datasheet",
    "https://printer.local/specs",
    "https://intranet.internal/api",
    "https://user:pass@www.fortinet.com/products",
  ];
  for (const url of blockedOemUrls) {
    let rejected = false;
    try {
      await validateAndResolvePublicHttpsUrl(url, { skipDns: true });
    } catch {
      rejected = true;
    }
    assert.ok(rejected, `OEM public SSRF guard failed to reject: ${url}`);
  }

  const allowedOemUrl = await validateAndResolvePublicHttpsUrl(
    "https://www.fortinet.com/products",
    { skipDns: true }
  );
  assert.equal(allowedOemUrl.hostname, "www.fortinet.com");

  assert.equal(OemImportWebsiteBodySchema.safeParse({ url: "bad" }).success, false);
  assert.equal(
    OemImportWebsiteBodySchema.safeParse({ url: "https://www.fortinet.com/products" }).success,
    true
  );

  // Datasheet 15 MB cap + %PDF- magic byte check
  const oversizedDatasheet = Buffer.concat([
    Buffer.from("%PDF-1.7\n"),
    Buffer.alloc(MAX_OEM_DATASHEET_BYTES),
  ]);
  const oversizeCheck = validateUploadedPdfBuffer({
    fileName: "datasheet.pdf",
    mimeType: "application/pdf",
    buffer: oversizedDatasheet,
    maxBytes: MAX_OEM_DATASHEET_BYTES,
  });
  assert.equal(oversizeCheck.valid, false);

  const validDatasheetCheck = validateUploadedPdfBuffer({
    fileName: "../../ngfw-datasheet.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nSpec sheet content"),
    maxBytes: MAX_OEM_DATASHEET_BYTES,
  });
  assert.equal(validDatasheetCheck.valid, true);
  if (validDatasheetCheck.valid) {
    assert.equal(validDatasheetCheck.sanitizedFileName, "ngfw-datasheet.pdf");
  }

  passed++;
  console.log("PASS [7/12]: OEM public-HTTPS SSRF guard & 15 MB datasheet validation");

  // 8. Pre-VAPT Hardening Checks (Port/IPv6 SSRF, URL XSS, Word HTML Escaping, Date Validity)
  for (const portBlocked of [
    "https://www.becil.com:8443/rfp.pdf",
    "https://www.becil.com:22/rfp.pdf",
  ]) {
    let blockedPort = false;
    try {
      await validateAndResolveSafeUrl(portBlocked, { skipDns: true });
    } catch {
      blockedPort = true;
    }
    assert.ok(blockedPort, `Govt SSRF guard must block non-443 port: ${portBlocked}`);
  }

  let blockedOemPort = false;
  try {
    await validateAndResolvePublicHttpsUrl("https://www.fortinet.com:8080/products", {
      skipDns: true,
    });
  } catch {
    blockedOemPort = true;
  }
  assert.ok(blockedOemPort, "OEM SSRF guard must block non-443 port");

  for (const ipv6Blocked of ["64:ff9b::127.0.0.1", "100::1", "fec0::1", "2001:db8::1"]) {
    assert.equal(
      isBlockedIpAddress(ipv6Blocked),
      true,
      `IPv6 reserved range must be blocked: ${ipv6Blocked}`
    );
  }

  assert.equal(sanitizeExternalHttpUrl("JAVASCRIPT:alert(1)"), null);
  assert.equal(sanitizeExternalHttpUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(sanitizeExternalHttpUrl("http://127.0.0.1/internal"), null);
  assert.equal(
    resolveUrl("https://www.becil.com/tenders", "javascript:void(0)"),
    null
  );
  assert.equal(
    resolveUrl("https://www.becil.com/tenders", "/docs/rfp.pdf"),
    "https://www.becil.com/docs/rfp.pdf"
  );

  const wordHtml = buildWordCompatibleHtml(
    "</title><script>alert(1)</script>",
    "Body <img src=x onerror=alert(1)>"
  );
  assert.equal(wordHtml.includes("<script>"), false);
  assert.equal(wordHtml.includes("<img"), false);

  assert.equal(parseIndianPortalDate("31-02-2026"), null);
  assert.equal(parseIndianPortalDate("25-02-2026"), "2026-02-25");

  passed++;
  console.log(
    "PASS [8/12]: Port/IPv6 SSRF, protocol XSS, Word HTML escaping & calendar date checks"
  );

  // 9. Admin Fail-Closed & Privilege Boundary Checks
  const prevAdmins = process.env.ADMIN_EMAILS;
  try {
    process.env.ADMIN_EMAILS = "";
    assert.equal(isAdminEmail("admin@example.com"), false, "ADMIN_EMAILS empty must fail closed");
    delete process.env.ADMIN_EMAILS;
    assert.equal(isAdminEmail("admin@example.com"), false, "ADMIN_EMAILS unset must fail closed");
    process.env.ADMIN_EMAILS = "Admin@TenderIQ.in, ops@tenderiq.in";
    assert.equal(isAdminEmail("admin@tenderiq.in"), true, "Case-insensitive admin match");
    assert.equal(isAdminEmail("user@tenderiq.in"), false, "Non-admin must be denied");
  } finally {
    if (prevAdmins === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = prevAdmins;
  }
  const adminRouteSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/admin/workspaces/route.ts"),
    "utf-8"
  );
  assert.ok(adminRouteSrc.includes("requireAdminUser()"), "Admin API must call requireAdminUser()");
  assert.ok(adminRouteSrc.includes("z.string().uuid()"), "Admin API must validate userId as UUID");
  assert.ok(adminRouteSrc.includes("enforceApiRateLimit"), "Admin API must enforce rate limiting");
  passed++;
  console.log("PASS [9/12]: Admin fail-closed auth, UUID validation & rate limiting");

  // 10. Workspace Mass-Assignment & Privilege Escalation Guard
  const workspaceRouteSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/workspace/route.ts"),
    "utf-8"
  );
  assert.ok(
    workspaceRouteSrc.includes("FORBIDDEN_WORKSPACE_KEYS"),
    "Workspace route must reject forbidden privilege keys"
  );
  assert.ok(workspaceRouteSrc.includes(".strict()"), "Workspace schema must be strict");
  assert.ok(
    workspaceRouteSrc.includes("supabase.auth.getUser()"),
    "Workspace route must derive user_id from verified auth session"
  );
  assert.ok(
    workspaceRouteSrc.includes("enforceApiRateLimit"),
    "Workspace route must enforce rate limiting"
  );
  passed++;
  console.log("PASS [10/12]: Workspace mass-assignment rejection & session-bound user_id");

  // 11. Supabase SQL RLS & Column-Level Tier Protection
  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/schema.sql"),
    "utf-8"
  );
  for (const table of ["live_tenders", "sync_logs", "user_workspaces", "sent_alerts"]) {
    assert.ok(
      schemaSql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`),
      `RLS must be enabled on public.${table}`
    );
  }
  assert.ok(
    schemaSql.includes("REVOKE UPDATE (license_tier) ON public.user_workspaces FROM authenticated, anon;"),
    "authenticated/anon must not have direct UPDATE privilege on license_tier"
  );
  assert.ok(
    schemaSql.includes("prevent_workspace_tier_tampering"),
    "Trigger must prevent direct license_tier tampering"
  );
  passed++;
  console.log("PASS [11/12]: Supabase RLS on all 4 tables & license_tier tamper protection");

  // 12. API Rate-Limit Coverage, Safe Error Redaction & Client Secret Scan
  const requiredRateLimitedRoutes = [
    "src/app/api/check-tender-updates/route.ts",
    "src/app/api/pre-bid-queries/route.ts",
    "src/app/api/alerts/send-digest/route.ts",
    "src/app/api/live-tenders/route.ts",
    "src/app/api/ingest/feed/route.ts",
    "src/app/api/sync-portals/route.ts",
    "src/app/api/analyze-rfp/route.ts",
    "src/app/api/analyze-live-tender/route.ts",
    "src/app/api/fill-custom-template/route.ts",
    "src/app/api/oem/import-website/route.ts",
    "src/app/api/oem/import-datasheet/route.ts",
  ];
  for (const rel of requiredRateLimitedRoutes) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf-8");
    assert.ok(src.includes("enforceApiRateLimit"), `${rel} must enforce rate limiting`);
  }

  const checkUpdatesSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/check-tender-updates/route.ts"),
    "utf-8"
  );
  assert.ok(checkUpdatesSrc.includes("fetchPortalHtml"), "check-tender-updates must use SSRF-safe fetchPortalHtml");
  assert.ok(checkUpdatesSrc.includes("captcha_protected"), "check-tender-updates must handle CAPTCHA cleanly");

  const digestSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/alerts/send-digest/route.ts"),
    "utf-8"
  );
  assert.ok(digestSrc.includes("authorizeIngestRequest"), "send-digest cron must verify INGEST_API_KEY");
  assert.ok(digestSrc.includes("sanitizeExternalHttpUrl"), "send-digest must sanitize app/portal URLs");

  // Confirm no server secrets referenced via process.env in client components
  const secretEnvNames = [
    "SUPABASE_SERVICE_ROLE_KEY",
    "GEMINI_API_KEY",
    "RESEND_API_KEY",
    "INGEST_API_KEY",
    "ADMIN_EMAILS",
  ];
  const scanDir = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scanDir(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, "utf-8");
        for (const name of secretEnvNames) {
          assert.equal(
            content.includes(`process.env.${name}`),
            false,
            `Client component ${full} must not reference process.env.${name}`
          );
        }
      }
    }
  };
  scanDir(path.join(process.cwd(), "src/components"));

  // Check .next/static bundle if present
  const nextStaticDir = path.join(process.cwd(), ".next/static");
  if (fs.existsSync(nextStaticDir)) {
    const scanBuilt = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) scanBuilt(full);
        else if (entry.name.endsWith(".js")) {
          const content = fs.readFileSync(full, "utf-8");
          for (const name of secretEnvNames) {
            assert.equal(
              content.includes(`process.env.${name}`),
              false,
              `Client bundle ${full} must not reference process.env.${name}`
            );
          }
        }
      }
    };
    scanBuilt(nextStaticDir);
  }

  passed++;
  console.log("PASS [12/12]: All API routes rate-limited, SSRF-safe & zero client bundle secrets");

  console.log(`\nALL ${passed}/12 SECURITY AUDIT CHECKS PASSED.`);
}

run();
