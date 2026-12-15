import { z } from "zod";
import { MAX_SERVER_PDF_BYTES } from "@/lib/security/url-guard";

export const MAX_OEM_DATASHEET_BYTES = 15 * 1024 * 1024; // 15 MB

export function sanitizeFileName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? "document.pdf";
  const cleaned = base
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/^\.+/, "");
  if (!cleaned) return "document.pdf";
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned}.pdf`;
}

export function validatePdfMagicBytes(buffer: Buffer): boolean {
  if (buffer.byteLength < 5) return false;
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

export function validateUploadedPdfBuffer(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  maxBytes?: number;
}): { valid: true; sanitizedFileName: string } | { valid: false; error: string } {
  const { fileName, mimeType, buffer, maxBytes = MAX_SERVER_PDF_BYTES } = params;

  const isPdfNameOrMime =
    fileName.toLowerCase().endsWith(".pdf") ||
    mimeType === "application/pdf" ||
    mimeType === "application/x-pdf";

  if (!isPdfNameOrMime) {
    return { valid: false, error: "Only PDF (.pdf) documents are supported." };
  }

  if (buffer.byteLength === 0) {
    return { valid: false, error: "Uploaded PDF file is empty." };
  }

  if (buffer.byteLength > maxBytes) {
    return {
      valid: false,
      error: `PDF exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
    };
  }

  if (!validatePdfMagicBytes(buffer)) {
    return {
      valid: false,
      error: "Invalid PDF file signature (%PDF- magic bytes missing).",
    };
  }

  return { valid: true, sanitizedFileName: sanitizeFileName(fileName) };
}

export const CompanyProfileSchema = z
  .object({
    id: z.string().max(120),
    companyName: z.string().min(1).max(200),
    entityType: z.enum(["Pvt Ltd", "LLP", "Partnership", "Proprietorship"]),
    incorporationDate: z.string().max(32),
    dpiitRegistered: z.boolean(),
    dpiitNumber: z.string().max(80),
    dpiitSector: z.string().max(200),
    udyamRegistered: z.boolean(),
    udyamNumber: z.string().max(80),
    msmeCategory: z.enum(["Micro", "Small", "Medium", "None"]),
    udyamNicMatch: z.boolean(),
    miiClass: z.enum(["Class-I", "Class-II", "Non-Local"]),
    turnoverFy2324Lakhs: z.number().min(0),
    turnoverFy2425Lakhs: z.number().min(0),
    turnoverFy2526Lakhs: z.number().min(0),
    positiveNetWorth: z.boolean(),
    bankSolvencyLakhs: z.number().min(0),
    certifications: z.array(z.string().max(80)).max(25),
    oemPartnerships: z.array(z.string().max(100)).max(50),
    isOemManufacturer: z.boolean(),
    workOrders: z
      .array(
        z.object({
          id: z.string().max(120),
          title: z.string().max(300),
          client: z.string().max(200),
          valueLakhs: z.number().min(0),
          domain: z.string().max(100),
          completionYear: z.number().int().min(1990).max(2100),
        })
      )
      .max(100),
    founderExperienceYears: z.number().min(0).max(80),
    founderCredentials: z.string().max(300),
    statePresence: z.array(z.string().max(80)).max(40),
  })
  .passthrough();

export const AnalyzeLiveTenderBodySchema = z.object({
  tenderId: z.string().trim().min(1).max(120),
  profile: CompanyProfileSchema,
});

export const SyncPortalsBodySchema = z.object({
  portals: z
    .array(z.enum(["becil", "negd", "stpi", "nicsi", "gem", "cppp"]))
    .max(10)
    .optional(),
});

export const CustomTemplateFieldsSchema = z
  .array(z.string().trim().min(1).max(500))
  .min(1)
  .max(200);

export const IngestFeedBodySchema = z.object({
  source: z.string().trim().max(120).optional(),
  tenders: z
    .array(
      z
        .object({
          portal: z
            .enum([
              "GeM",
              "CPPP",
              "State eProcure",
              "NICSI",
              "STPI",
              "BECIL",
              "NeGD",
            ])
            .optional(),
          referenceNumber: z.string().max(200).nullable().optional(),
          title: z.string().trim().min(3).max(600),
          department: z.string().max(400).optional(),
          location: z.string().max(200).optional(),
          state: z.string().max(100).optional(),
          publishedDate: z.string().max(64).nullable().optional(),
          submissionDeadline: z.string().max(64).nullable().optional(),
          estimatedValueLakhs: z.number().min(0).nullable().optional(),
          emdAmountLakhs: z.number().min(0).nullable().optional(),
          sourceUrl: z.string().max(1000).optional(),
          documents: z
            .array(
              z.object({
                title: z.string().max(300).optional(),
                type: z
                  .enum([
                    "NIT",
                    "RFP",
                    "BOQ",
                    "ATC",
                    "Corrigendum",
                    "Pre-Bid Minutes",
                  ])
                  .optional(),
                fileName: z.string().max(300).optional(),
                downloadUrl: z.string().max(1000).optional(),
                publishedDate: z.string().max(64).nullable().optional(),
              })
            )
            .max(30)
            .optional(),
        })
        .passthrough()
    )
    .max(250),
  portalLogs: z
    .array(
      z.object({
        connectorId: z.enum(["becil", "negd", "stpi", "nicsi", "gem", "cppp"]),
        portal: z.enum([
          "GeM",
          "CPPP",
          "State eProcure",
          "NICSI",
          "STPI",
          "BECIL",
          "NeGD",
        ]),
        name: z.string().max(150),
        sourceUrl: z.string().max(500),
        status: z.enum(["synced", "captcha_protected", "error", "idle"]),
        lastSyncedAt: z.string().max(64).nullable(),
        fetchedCount: z.number().int().min(0),
        newCount: z.number().int().min(0).optional(),
        updatedCount: z.number().int().min(0).optional(),
        message: z.string().max(400),
      })
    )
    .max(20)
    .optional(),
});

export const OemImportWebsiteBodySchema = z.object({
  url: z.string().trim().min(8).max(1000),
});
