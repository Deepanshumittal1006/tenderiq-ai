import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  formatFriendlyGeminiError,
  generateStructuredJsonWithRetry,
} from "@/lib/gemini-client";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import {
  MAX_OEM_DATASHEET_BYTES,
  validateUploadedPdfBuffer,
} from "@/lib/security/validation";
import { OemCategory, OemCertification, OemProduct } from "@/types/oem";

const ALLOWED_CATEGORIES: OemCategory[] = [
  "Cybersecurity/NGFW",
  "CCTV & Surveillance",
  "Networking Switches",
  "Servers & Storage",
  "IT Infra & Endpoints",
  "Cloud/SIEM",
];

const ALLOWED_CERTS: OemCertification[] = [
  "STQC",
  "ISO 9001",
  "ISO 27001",
  "TEC/MTCTE",
];

const datasheetExtractionSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    products: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          modelName: { type: Type.STRING },
          category: { type: Type.STRING, enum: ALLOWED_CATEGORIES },
          keySpecs: { type: Type.ARRAY, items: { type: Type.STRING } },
          miiLocalContentPct: { type: Type.NUMBER },
          warrantyYears: { type: Type.INTEGER },
        },
        required: [
          "modelName",
          "category",
          "keySpecs",
          "miiLocalContentPct",
          "warrantyYears",
        ],
      },
    },
  },
  required: ["certifications", "products"],
};

export async function POST(req: NextRequest) {
  const limited = enforceApiRateLimit(req, "oem-import-datasheet", 12, 60_000);
  if (limited) return limited;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "") {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is missing in .env.local. Add GEMINI_API_KEY=<your-key> and restart the server.",
      },
      { status: 400 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No product datasheet PDF uploaded." },
        { status: 400 }
      );
    }

    const pdfBuffer = Buffer.from(await file.arrayBuffer());
    const pdfCheck = validateUploadedPdfBuffer({
      fileName: file.name,
      mimeType: file.type,
      buffer: pdfBuffer,
      maxBytes: MAX_OEM_DATASHEET_BYTES,
    });
    if (!pdfCheck.valid) {
      return NextResponse.json({ error: pdfCheck.error }, { status: 400 });
    }

    const prompt = `You are an Enterprise Hardware & Cybersecurity Datasheet Analyst.
Extract the product model(s), category, key technical specifications (throughput, ports, resolution, IP/IK protection ratings, storage, compliance), MII (Make in India) local content %, warranty years, and certifications explicitly present in this OEM (Original Equipment Manufacturer) Datasheet PDF.
Write keySpecs in clear, readable everyday English and expand specialized acronyms (such as STQC, TEC/MTCTE, or NGFW) on first mention where helpful.
Allowed categories: ${ALLOWED_CATEGORIES.join(", ")}.
Allowed certifications: ${ALLOWED_CERTS.join(", ")}.
Do not invent specs not written in the datasheet. Default warrantyYears to 3 if unstated, and miiLocalContentPct to 0 if unstated.`;

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const response = await generateStructuredJsonWithRetry(
      ai,
      model,
      [
        { text: prompt },
        {
          inlineData: {
            mimeType: "application/pdf",
            data: pdfBuffer.toString("base64"),
          },
        },
      ],
      datasheetExtractionSchema,
      0.1
    );

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty extraction response." },
        { status: 502 }
      );
    }

    const extracted = JSON.parse(rawText) as {
      certifications?: string[];
      products?: Array<{
        modelName: string;
        category: OemCategory;
        keySpecs: string[];
        miiLocalContentPct: number;
        warrantyYears: number;
      }>;
    };

    const products: OemProduct[] = (extracted.products ?? [])
      .filter((p) => p && p.modelName?.trim())
      .slice(0, 12)
      .map((p, idx) => ({
        id: `prod-ds-${Date.now()}-${idx}`,
        modelName: p.modelName.trim(),
        category: ALLOWED_CATEGORIES.includes(p.category)
          ? p.category
          : "IT Infra & Endpoints",
        keySpecs: Array.isArray(p.keySpecs)
          ? p.keySpecs.map((s) => s.trim()).filter(Boolean).slice(0, 12)
          : [],
        miiLocalContentPct: Math.max(
          0,
          Math.min(100, Number(p.miiLocalContentPct) || 0)
        ),
        warrantyYears: Math.max(1, Math.min(10, Number(p.warrantyYears) || 3)),
        source: "datasheet",
      }));

    const certifications = (extracted.certifications ?? []).filter(
      (c): c is OemCertification => ALLOWED_CERTS.includes(c as OemCertification)
    );

    return NextResponse.json({
      fileName: pdfCheck.sanitizedFileName,
      certifications,
      products,
    });
  } catch (err) {
    const friendly = formatFriendlyGeminiError(err);
    return NextResponse.json(
      { error: friendly.message },
      { status: friendly.httpStatus }
    );
  }
}
