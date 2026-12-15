import { sanitizeExternalHttpUrl } from "@/lib/security/safe-url";
import { validateAndResolveSafeUrl } from "@/lib/security/url-guard";

export interface FetchHtmlResult {
  ok: boolean;
  status: number;
  html: string;
  captchaOrBotBlocked: boolean;
  errorMessage?: string;
}

const MAX_PORTAL_HTML_BYTES = 5 * 1024 * 1024; // 5 MB

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export function detectCaptchaOrBotBlock(status: number, body: string): boolean {
  if (status === 403 || status === 429 || status === 503) {
    if (
      /captcha|cloudflare|access denied|attention required|bot protection|incapsula|akamai|ddos/i.test(
        body
      )
    ) {
      return true;
    }
  }
  if (
    /<title[^>]*>.*?(captcha|just a moment|access denied|security check).*?<\/title>/i.test(
      body
    )
  ) {
    return true;
  }
  if (
    /g-recaptcha|h-captcha|cf-turnstile|Enter Captcha|captchaCode|verify you are human/i.test(
      body
    ) &&
    body.length < 30000
  ) {
    return true;
  }
  return false;
}

export async function fetchPortalHtml(
  url: string,
  timeoutMs = 15000
): Promise<FetchHtmlResult> {
  try {
    let currentUrl = (await validateAndResolveSafeUrl(url)).toString();
    const maxRedirects = 3;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const res = await fetch(currentUrl, {
        method: "GET",
        headers: {
          "User-Agent": DEFAULT_USER_AGENT,
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-IN,en;q=0.9",
          "Cache-Control": "no-cache",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === maxRedirects) {
          return {
            ok: false,
            status: res.status,
            html: "",
            captchaOrBotBlocked: false,
            errorMessage: "Unsafe or excessive portal redirects blocked",
          };
        }
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = (await validateAndResolveSafeUrl(nextUrl)).toString();
        continue;
      }

      const declaredLen = Number(res.headers.get("content-length") || 0);
      if (declaredLen > MAX_PORTAL_HTML_BYTES) {
        return {
          ok: false,
          status: res.status,
          html: "",
          captchaOrBotBlocked: false,
          errorMessage: "Portal HTML response exceeded 5 MB limit",
        };
      }

      let html = "";
      if (res.body) {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            total += value.byteLength;
            if (total > MAX_PORTAL_HTML_BYTES) {
              await reader.cancel().catch(() => {});
              return {
                ok: false,
                status: res.status,
                html: "",
                captchaOrBotBlocked: false,
                errorMessage: "Portal HTML response exceeded 5 MB limit",
              };
            }
            chunks.push(value);
          }
        }
        html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString(
          "utf-8"
        );
      }

      const captchaOrBotBlocked = detectCaptchaOrBotBlock(res.status, html);

      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          html,
          captchaOrBotBlocked: captchaOrBotBlocked || res.status === 403,
          errorMessage: `HTTP ${res.status} from portal`,
        };
      }

      if (captchaOrBotBlocked) {
        return {
          ok: false,
          status: res.status,
          html,
          captchaOrBotBlocked: true,
          errorMessage: "CAPTCHA or anti-bot challenge page returned",
        };
      }

      return {
        ok: true,
        status: res.status,
        html,
        captchaOrBotBlocked: false,
      };
    }

    return {
      ok: false,
      status: 0,
      html: "",
      captchaOrBotBlocked: false,
      errorMessage: "Portal redirect limit exceeded",
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Network error fetching portal";
    return {
      ok: false,
      status: 0,
      html: "",
      captchaOrBotBlocked: false,
      errorMessage: msg,
    };
  }
}

export function resolveUrl(baseUrl: string, href: string | undefined): string | null {
  return sanitizeExternalHttpUrl(href, baseUrl);
}
