import dns from "node:dns/promises";
import net from "node:net";

const ALLOWED_HOST_SUFFIXES = [
  ".gov.in",
  ".nic.in",
  "becil.com",
  ".becil.com",
  "stpi.in",
  ".stpi.in",
  "gem.gov.in",
  ".gem.gov.in",
  "cdac.in",
  ".cdac.in",
];

export const MAX_SERVER_PDF_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_OEM_HTML_BYTES = 2 * 1024 * 1024; // 2 MB

const BLOCKED_INTERNAL_HOST_SUFFIXES = [
  "localhost",
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".arpa",
];

export function isAllowedPublicHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host || host.endsWith(".") || net.isIP(host) !== 0 || !host.includes(".")) {
    return false;
  }
  return !BLOCKED_INTERNAL_HOST_SUFFIXES.some((suffix) =>
    suffix.startsWith(".") ? host.endsWith(suffix) : host === suffix
  );
}

export function isAllowedGovtHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host || host.endsWith(".") || net.isIP(host) !== 0) {
    return false;
  }
  return ALLOWED_HOST_SUFFIXES.some((suffix) =>
    suffix.startsWith(".") ? host.endsWith(suffix) : host === suffix
  );
}

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map(Number);
  return (
    ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
  );
}

function isInCidr4(ipInt: number, base: string, maskBits: number): boolean {
  const baseInt = ipv4ToInt(base);
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isBlockedIpAddress(ip: string): boolean {
  const clean = ip.trim().toLowerCase().split("%")[0];

  if (net.isIPv4(clean)) {
    const val = ipv4ToInt(clean);
    return (
      isInCidr4(val, "0.0.0.0", 8) || // "This" network
      isInCidr4(val, "10.0.0.0", 8) || // Private RFC 1918
      isInCidr4(val, "100.64.0.0", 10) || // CGNAT RFC 6598
      isInCidr4(val, "127.0.0.0", 8) || // Loopback
      isInCidr4(val, "169.254.0.0", 16) || // Link-local / Cloud metadata
      isInCidr4(val, "172.16.0.0", 12) || // Private RFC 1918
      isInCidr4(val, "192.0.0.0", 24) || // IETF protocol assignments
      isInCidr4(val, "192.168.0.0", 16) || // Private RFC 1918
      isInCidr4(val, "198.18.0.0", 15) || // Benchmarking
      isInCidr4(val, "224.0.0.0", 4) // Multicast & Reserved >= 224.0.0.0
    );
  }

  if (net.isIPv6(clean)) {
    if (clean === "::" || clean === "::1") return true;
    // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1
    if (clean.startsWith("::ffff:")) {
      const mapped = clean.slice("::ffff:".length);
      if (net.isIPv4(mapped)) return isBlockedIpAddress(mapped);
      const hexParts = mapped.split(":");
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isBlockedIpAddress(v4);
        }
      }
    }
    // Unique local fc00::/7, link-local fe80::/10, deprecated site-local fec0::/10, multicast ff00::/8,
    // NAT64 well-known 64:ff9b::/96, discard 100::/64, documentation 2001:db8::/32
    if (
      clean.startsWith("fc") ||
      clean.startsWith("fd") ||
      /^fe[89ab]/.test(clean) ||
      /^fe[c-f]/.test(clean) ||
      clean.startsWith("ff") ||
      clean.startsWith("64:ff9b:") ||
      clean.startsWith("100::") ||
      clean.startsWith("2001:db8:")
    ) {
      return true;
    }
    return false;
  }

  // Reject unparseable IP strings conservatively
  return true;
}

export async function validateAndResolveSafeUrl(
  rawUrl: string,
  options?: { skipDns?: boolean }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Only HTTPS URLs are permitted by SSRF security policy.");
  }

  if (parsed.port !== "" && parsed.port !== "443") {
    throw new Error("Only standard HTTPS port 443 is permitted by SSRF policy.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not permitted.");
  }

  if (!isAllowedGovtHost(parsed.hostname)) {
    throw new Error(
      `Host "${parsed.hostname}" is not on the verified Indian Government portal allowlist.`
    );
  }

  if (!options?.skipDns) {
    const records = await dns.lookup(parsed.hostname, { all: true });
    if (!records || records.length === 0) {
      throw new Error(`DNS resolution returned no records for ${parsed.hostname}.`);
    }
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        throw new Error(
          `Blocked unsafe destination IP (${rec.address}) for ${parsed.hostname}.`
        );
      }
    }
  }

  return parsed;
}

export async function safeFetchPdfWithLimit(
  rawUrl: string,
  maxBytes = MAX_SERVER_PDF_BYTES,
  timeoutMs = 15000
): Promise<{ buffer: Buffer; contentType: string; finalUrl: string }> {
  let currentUrl = (await validateAndResolveSafeUrl(rawUrl)).toString();
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(currentUrl, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "application/pdf,*/*",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === maxRedirects) {
        throw new Error("Unsafe or excessive HTTP redirects blocked.");
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await validateAndResolveSafeUrl(nextUrl)).toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`Government portal returned HTTP ${res.status}.`);
    }

    const declaredLen = Number(res.headers.get("content-length") || 0);
    if (declaredLen > maxBytes) {
      throw new Error(
        `Official PDF exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB safety limit.`
      );
    }

    if (!res.body) {
      throw new Error("Empty response body received from government portal.");
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new Error(
            `Official PDF download exceeded ${Math.round(maxBytes / (1024 * 1024))} MB limit.`
          );
        }
        chunks.push(value);
      }
    }

    const buffer = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    const contentType = res.headers.get("content-type") || "";
    return { buffer, contentType, finalUrl: currentUrl };
  }

  throw new Error("Redirect limit exceeded.");
}

export async function validateAndResolvePublicHttpsUrl(
  rawUrl: string,
  options?: { skipDns?: boolean }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Only HTTPS URLs are permitted by SSRF security policy.");
  }

  if (parsed.port !== "" && parsed.port !== "443") {
    throw new Error("Only standard HTTPS port 443 is permitted by SSRF policy.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not permitted.");
  }

  if (!isAllowedPublicHostname(parsed.hostname)) {
    throw new Error(
      `Host "${parsed.hostname}" is blocked (internal, local, or IP-literal hostnames are not permitted).`
    );
  }

  if (!options?.skipDns) {
    const records = await dns.lookup(parsed.hostname, { all: true });
    if (!records || records.length === 0) {
      throw new Error(`DNS resolution returned no records for ${parsed.hostname}.`);
    }
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        throw new Error(
          `Blocked unsafe destination IP (${rec.address}) for ${parsed.hostname}.`
        );
      }
    }
  }

  return parsed;
}

export async function safeFetchPublicHtmlWithLimit(
  rawUrl: string,
  maxBytes = MAX_OEM_HTML_BYTES,
  timeoutMs = 15000
): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = (await validateAndResolvePublicHttpsUrl(rawUrl)).toString();
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(currentUrl, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === maxRedirects) {
        throw new Error("Unsafe or excessive HTTP redirects blocked.");
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await validateAndResolvePublicHttpsUrl(nextUrl)).toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`Website returned HTTP ${res.status}.`);
    }

    const declaredLen = Number(res.headers.get("content-length") || 0);
    if (declaredLen > maxBytes) {
      throw new Error("Website HTML exceeds the 2 MB safety limit.");
    }

    if (!res.body) {
      throw new Error("Empty response body from OEM website.");
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new Error("Website HTML exceeded 2 MB safety limit.");
        }
        chunks.push(value);
      }
    }

    const html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString(
      "utf-8"
    );
    return { html, finalUrl: currentUrl };
  }

  throw new Error("Redirect limit exceeded.");
}
