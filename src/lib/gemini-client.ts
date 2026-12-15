import { GoogleGenAI, type Part, type Schema } from "@google/genai";

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function extractGeminiErrorDetails(err: unknown): {
  status?: number;
  rawMessage: string;
} {
  const obj = err as { status?: unknown; code?: unknown; message?: unknown } | null;
  let status =
    typeof obj?.status === "number"
      ? obj.status
      : typeof obj?.code === "number"
        ? obj.code
        : undefined;
  let rawMessage =
    err instanceof Error
      ? err.message
      : typeof obj?.message === "string"
        ? obj.message
        : "Gemini API request failed.";

  const jsonStart = rawMessage.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === "number" && !status) {
          status = parsed.error.code;
        }
        if (typeof parsed.error.message === "string" && parsed.error.message) {
          rawMessage = parsed.error.message;
        }
      }
    } catch {
      // Keep original rawMessage if JSON extraction fails
    }
  }

  return { status, rawMessage };
}

export function isTransientStatus(status?: number, message = ""): boolean {
  if (status === 503 || status === 429) return true;
  return /\b(503|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded/i.test(
    message
  );
}

export function isServiceUnavailable503(status?: number, message = ""): boolean {
  if (status === 503) return true;
  return /\b503\b|UNAVAILABLE|high demand|overloaded/i.test(message);
}

export function formatFriendlyGeminiError(err: unknown): {
  httpStatus: number;
  message: string;
} {
  const { status, rawMessage } = extractGeminiErrorDetails(err);

  if (isServiceUnavailable503(status, rawMessage)) {
    return {
      httpStatus: 503,
      message:
        "Gemini AI is temporarily busy (503 Service Unavailable). Automatic retries and fallback were attempted—please wait a few seconds and try again.",
    };
  }
  if (status === 429 || /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      httpStatus: 429,
      message:
        "Gemini API rate limit or quota reached (429). Please wait a moment and try again, or verify your quota in Google AI Studio.",
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|permission/i.test(rawMessage)
  ) {
    return {
      httpStatus: 401,
      message:
        "Gemini API authentication failed. Please check that GEMINI_API_KEY in .env.local is valid.",
    };
  }
  if (status === 404) {
    return {
      httpStatus: 404,
      message:
        "The configured Gemini model was not found (404). Please verify GEMINI_MODEL in .env.local.",
    };
  }

  return {
    httpStatus: status && status >= 400 && status < 600 ? status : 500,
    message: rawMessage.replace(/\s+/g, " ").trim(),
  };
}

export async function generateStructuredJsonWithRetry(
  ai: GoogleGenAI,
  primaryModel: string,
  parts: Part[],
  responseSchema: Schema,
  temperature = 0.1
) {
  const invokeModel = (modelName: string) =>
    ai.models.generateContent({
      model: modelName,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema,
        temperature,
      },
    });

  const retryDelaysMs = [2000, 4000];
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await invokeModel(primaryModel);
    } catch (err) {
      lastError = err;
      const { status, rawMessage } = extractGeminiErrorDetails(err);
      if (isTransientStatus(status, rawMessage) && attempt < 2) {
        await sleep(retryDelaysMs[attempt]);
        continue;
      }
      break;
    }
  }

  const { status, rawMessage } = extractGeminiErrorDetails(lastError);
  if (
    primaryModel === "gemini-3.5-flash-lite" &&
    isServiceUnavailable503(status, rawMessage)
  ) {
    const fallbackModel = "gemini-3.5-flash";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await invokeModel(fallbackModel);
      } catch (fallbackErr) {
        lastError = fallbackErr;
        const fb = extractGeminiErrorDetails(fallbackErr);
        if (isTransientStatus(fb.status, fb.rawMessage) && attempt === 0) {
          await sleep(2000);
          continue;
        }
        break;
      }
    }
  }

  throw lastError;
}
