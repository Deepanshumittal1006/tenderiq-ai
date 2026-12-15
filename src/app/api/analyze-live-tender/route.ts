import { NextRequest, NextResponse } from "next/server";
import { CompanyProfile } from "@/types/tender";
import { evaluateTenderEligibility } from "@/lib/eligibility-engine";
import { formatFriendlyGeminiError } from "@/lib/gemini-client";
import { analyzePdfBufferWithGemini } from "@/lib/rfp-analyzer";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import {
  MAX_SERVER_PDF_BYTES,
  safeFetchPdfWithLimit,
} from "@/lib/security/url-guard";
import {
  AnalyzeLiveTenderBodySchema,
  validatePdfMagicBytes,
} from "@/lib/security/validation";
import { jsonTenderStore } from "@/lib/storage/tender-store";

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "analyze-live-tender", 12, 60_000);
  if (limited) return limited;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "") {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is missing in .env.local. Add GEMINI_API_KEY=<your-key> and restart the Next.js server.",
      },
      { status: 400 }
    );
  }

  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsedBody = AnalyzeLiveTenderBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: "Valid tenderId and CompanyProfile are required." },
        { status: 400 }
      );
    }

    const existing = await jsonTenderStore.getLiveTenderById(
      parsedBody.data.tenderId
    );
    if (!existing) {
      return NextResponse.json(
        { error: "Live synced tender not found in store." },
        { status: 404 }
      );
    }

    const pdfDoc =
      existing.officialDocuments.find(
        (d) => d.downloadUrl && d.downloadUrl.toLowerCase().includes(".pdf")
      ) ?? existing.officialDocuments.find((d) => Boolean(d.downloadUrl));

    if (!pdfDoc?.downloadUrl) {
      return NextResponse.json(
        {
          error:
            "This portal listing does not expose a direct PDF link. Please download the RFP from the portal and upload it manually via 'Analyze RFP PDF'.",
        },
        { status: 422 }
      );
    }

    let fetched: { buffer: Buffer; contentType: string; finalUrl: string };
    try {
      fetched = await safeFetchPdfWithLimit(
        pdfDoc.downloadUrl,
        MAX_SERVER_PDF_BYTES,
        15000
      );
    } catch (fetchErr) {
      const reason =
        fetchErr instanceof Error ? fetchErr.message : "Portal fetch blocked.";
      return NextResponse.json(
        {
          error: `${reason} Please download the PDF from the portal and upload it manually via 'Analyze RFP PDF'.`,
        },
        { status: 422 }
      );
    }

    if (
      !validatePdfMagicBytes(fetched.buffer) &&
      !fetched.contentType.includes("pdf")
    ) {
      return NextResponse.json(
        {
          error:
            "Portal returned an HTML/CAPTCHA page instead of raw PDF bytes. Please open the portal link, download the PDF, and upload it via 'Analyze RFP PDF'.",
        },
        { status: 422 }
      );
    }

    if (!validatePdfMagicBytes(fetched.buffer)) {
      return NextResponse.json(
        {
          error:
            "Downloaded document did not have a valid %PDF- header. Please upload the PDF manually via 'Analyze RFP PDF'.",
        },
        { status: 422 }
      );
    }

    const enriched = await analyzePdfBufferWithGemini({
      apiKey,
      pdfBuffer: fetched.buffer,
      fileName: pdfDoc.fileName,
      existingTender: existing,
    });

    await jsonTenderStore.updateLiveTender(enriched);
    const evaluation = evaluateTenderEligibility(
      enriched,
      parsedBody.data.profile as unknown as CompanyProfile
    );

    return NextResponse.json({ tender: enriched, evaluation });
  } catch (err) {
    const friendly = formatFriendlyGeminiError(err);
    return NextResponse.json(
      { error: friendly.message },
      { status: friendly.httpStatus }
    );
  }
}
