import { NextRequest, NextResponse } from "next/server";
import { CompanyProfile } from "@/types/tender";
import { evaluateTenderEligibility } from "@/lib/eligibility-engine";
import { formatFriendlyGeminiError } from "@/lib/gemini-client";
import { analyzePdfBufferWithGemini } from "@/lib/rfp-analyzer";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import {
  CompanyProfileSchema,
  validateUploadedPdfBuffer,
} from "@/lib/security/validation";

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "analyze-rfp", 12, 60_000);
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
    const formData = await req.formData();
    const file = formData.get("file");
    const profileRaw = formData.get("profile");
    const blobKeyRaw = formData.get("blobKey");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No RFP PDF file uploaded." },
        { status: 400 }
      );
    }

    if (typeof profileRaw !== "string") {
      return NextResponse.json(
        { error: "Active CompanyProfile JSON is required." },
        { status: 400 }
      );
    }

    let parsedProfileJson: unknown;
    try {
      parsedProfileJson = JSON.parse(profileRaw);
    } catch {
      return NextResponse.json(
        { error: "Malformed CompanyProfile JSON payload." },
        { status: 400 }
      );
    }

    const profileCheck = CompanyProfileSchema.safeParse(parsedProfileJson);
    if (!profileCheck.success) {
      return NextResponse.json(
        { error: "Invalid CompanyProfile payload." },
        { status: 400 }
      );
    }

    const pdfBuffer = Buffer.from(await file.arrayBuffer());
    const pdfCheck = validateUploadedPdfBuffer({
      fileName: file.name,
      mimeType: file.type,
      buffer: pdfBuffer,
    });
    if (!pdfCheck.valid) {
      return NextResponse.json({ error: pdfCheck.error }, { status: 400 });
    }

    const profile = profileCheck.data as unknown as CompanyProfile;

    const safeBlobKey =
      typeof blobKeyRaw === "string" &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(blobKeyRaw.trim())
        ? blobKeyRaw.trim()
        : undefined;

    const tender = await analyzePdfBufferWithGemini({
      apiKey,
      pdfBuffer,
      fileName: pdfCheck.sanitizedFileName,
      blobKey: safeBlobKey,
    });

    const evaluation = evaluateTenderEligibility(tender, profile);

    return NextResponse.json({ tender, evaluation });
  } catch (err) {
    const friendly = formatFriendlyGeminiError(err);
    return NextResponse.json(
      { error: friendly.message },
      { status: friendly.httpStatus }
    );
  }
}
