import { NextRequest, NextResponse } from "next/server";
import { CompanyProfile } from "@/types/tender";
import { evaluateTenderEligibility } from "@/lib/eligibility-engine";
import { formatFriendlyGeminiError } from "@/lib/gemini-client";
import {
  AttachedPdfInput,
  analyzePdfBuffersWithGemini,
} from "@/lib/rfp-analyzer";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import {
  CompanyProfileSchema,
  validateUploadedPdfBuffer,
} from "@/lib/security/validation";

const MAX_FILES_PER_REQUEST = 10;
const MAX_SINGLE_PDF_BYTES = 20 * 1024 * 1024; // 20 MB per file
const MAX_COMBINED_PDF_BYTES = 40 * 1024 * 1024; // 40 MB combined cap

function sanitizeBlobKey(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return /^[a-zA-Z0-9_-]{1,100}$/.test(trimmed) ? trimmed : undefined;
}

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
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return NextResponse.json(
        {
          error:
            "Combined upload could not be read (payload may exceed serverless size limits). Try removing large files or switch to 'Analyze Separately'.",
        },
        { status: 413 }
      );
    }

    const multiEntries = formData.getAll("files");
    const singleEntry = formData.get("file");
    const profileRaw = formData.get("profile");
    const blobKeyRaw = formData.get("blobKey");
    const blobKeysRaw = formData.get("blobKeys");

    const rawFiles: File[] = [];
    for (const entry of multiEntries) {
      if (entry instanceof File && entry.size > 0) rawFiles.push(entry);
    }
    if (rawFiles.length === 0 && singleEntry instanceof File) {
      rawFiles.push(singleEntry);
    }

    if (rawFiles.length === 0) {
      return NextResponse.json(
        { error: "No RFP PDF file uploaded." },
        { status: 400 }
      );
    }

    if (rawFiles.length > MAX_FILES_PER_REQUEST) {
      return NextResponse.json(
        {
          error: `You can upload at most ${MAX_FILES_PER_REQUEST} PDF files at a time.`,
        },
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

    let blobKeys: Array<string | undefined> = [];
    if (typeof blobKeysRaw === "string") {
      try {
        const parsedKeys = JSON.parse(blobKeysRaw);
        if (Array.isArray(parsedKeys)) {
          blobKeys = parsedKeys.map(sanitizeBlobKey);
        }
      } catch {
        // Ignore malformed optional blobKeys
      }
    } else if (blobKeyRaw) {
      blobKeys = [sanitizeBlobKey(blobKeyRaw)];
    }

    let combinedBytes = 0;
    const attachedFiles: AttachedPdfInput[] = [];

    for (let i = 0; i < rawFiles.length; i++) {
      const file = rawFiles[i];
      if (file.size > MAX_SINGLE_PDF_BYTES) {
        return NextResponse.json(
          {
            error: `"${file.name}" exceeds the 20 MB per-file limit.`,
          },
          { status: 413 }
        );
      }

      combinedBytes += file.size;
      if (combinedBytes > MAX_COMBINED_PDF_BYTES) {
        return NextResponse.json(
          {
            error:
              "Combined PDF size exceeds the 40 MB safety limit. Remove a large file or switch to 'Analyze Separately'.",
          },
          { status: 413 }
        );
      }

      const pdfBuffer = Buffer.from(await file.arrayBuffer());
      const pdfCheck = validateUploadedPdfBuffer({
        fileName: file.name,
        mimeType: file.type,
        buffer: pdfBuffer,
        maxBytes: MAX_SINGLE_PDF_BYTES,
      });
      if (!pdfCheck.valid) {
        return NextResponse.json(
          { error: `${file.name}: ${pdfCheck.error}` },
          { status: 400 }
        );
      }

      attachedFiles.push({
        buffer: pdfBuffer,
        fileName: pdfCheck.sanitizedFileName,
        blobKey: blobKeys[i],
      });
    }

    const profile = profileCheck.data as unknown as CompanyProfile;
    const tender = await analyzePdfBuffersWithGemini({
      apiKey,
      files: attachedFiles,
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
