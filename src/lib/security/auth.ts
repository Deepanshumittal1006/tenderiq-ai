import crypto from "node:crypto";

export function timingSafeTokenEqual(provided: string, expected: string): boolean {
  const digestA = crypto.createHash("sha256").update(provided, "utf8").digest();
  const digestB = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function authorizeIngestRequest(params: {
  providedKey: string | undefined;
  expectedKey: string | undefined;
  nodeEnv: string | undefined;
}): { ok: true } | { ok: false; status: number; error: string } {
  const expected = params.expectedKey?.trim() ?? "";
  const provided = params.providedKey?.trim() ?? "";

  if (!expected) {
    if (params.nodeEnv === "production") {
      return {
        ok: false,
        status: 401,
        error: "INGEST_API_KEY must be configured in production.",
      };
    }
    return { ok: true };
  }

  if (!provided || !timingSafeTokenEqual(provided, expected)) {
    return {
      ok: false,
      status: 401,
      error: "Unauthorized: invalid or missing INGEST_API_KEY.",
    };
  }

  return { ok: true };
}
