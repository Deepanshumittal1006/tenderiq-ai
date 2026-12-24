import { savePdfBlob } from "@/lib/pdf-storage";
import { CompanyProfile, Tender } from "@/types/tender";

export const MAX_MULTI_PDF_COUNT = 10;
export const MAX_SINGLE_PDF_BYTES = 20 * 1024 * 1024; // 20 MB per file
export const MAX_COMBINED_PDF_BYTES = 40 * 1024 * 1024; // 40 MB combined

export function formatClientUploadError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "Failed to analyze RFP PDF.";
  const jsonStart = raw.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: string | { message?: string };
      };
      if (typeof parsed.error === "string") return parsed.error;
      if (parsed.error && typeof parsed.error.message === "string") {
        return parsed.error.message;
      }
    } catch {
      // Keep raw message
    }
  }
  return raw;
}

function validateClientPdf(file: File): void {
  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    throw new Error(`"${file.name}" is not a valid PDF (.pdf) document.`);
  }
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }
  if (file.size > MAX_SINGLE_PDF_BYTES) {
    throw new Error(`"${file.name}" exceeds the 20 MB per-file limit.`);
  }
}

export async function uploadAndAnalyzeRfpPdf(
  file: File,
  companyProfile: CompanyProfile
): Promise<Tender> {
  validateClientPdf(file);

  const blobKey = `rfp-blob-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await savePdfBlob(blobKey, file);

  const formData = new FormData();
  formData.append("file", file);
  formData.append("profile", JSON.stringify(companyProfile));
  formData.append("blobKey", blobKey);

  const res = await fetch("/api/analyze-rfp", {
    method: "POST",
    body: formData,
  });

  let data: { tender?: Tender; error?: string } = {};
  try {
    data = (await res.json()) as { tender?: Tender; error?: string };
  } catch {
    throw new Error(
      res.status === 413
        ? "Upload payload exceeded serverless size limits. Try a smaller PDF."
        : `Server returned an unexpected response (HTTP ${res.status}). Please try again.`
    );
  }

  if (!res.ok || !data.tender) {
    throw new Error(data.error || `Analysis failed (HTTP ${res.status}).`);
  }

  return data.tender;
}

export async function uploadAndAnalyzeCombinedRfpPdfs(
  files: File[],
  companyProfile: CompanyProfile
): Promise<Tender> {
  if (files.length === 0) {
    throw new Error("Please select at least one PDF document.");
  }
  if (files.length > MAX_MULTI_PDF_COUNT) {
    throw new Error(
      `You can upload at most ${MAX_MULTI_PDF_COUNT} PDF files at a time.`
    );
  }

  let totalBytes = 0;
  for (const file of files) {
    validateClientPdf(file);
    totalBytes += file.size;
  }
  if (totalBytes > MAX_COMBINED_PDF_BYTES) {
    throw new Error(
      "Combined PDF size exceeds the 40 MB safety limit. Remove a large file or switch to 'Analyze Separately'."
    );
  }

  const blobKeys: string[] = [];
  const formData = new FormData();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const blobKey = `rfp-blob-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
    await savePdfBlob(blobKey, file);
    blobKeys.push(blobKey);
    formData.append("files", file);
  }

  formData.append("profile", JSON.stringify(companyProfile));
  formData.append("blobKeys", JSON.stringify(blobKeys));

  const res = await fetch("/api/analyze-rfp", {
    method: "POST",
    body: formData,
  });

  let data: { tender?: Tender; error?: string } = {};
  try {
    data = (await res.json()) as { tender?: Tender; error?: string };
  } catch {
    throw new Error(
      res.status === 413
        ? "Combined PDF upload exceeded serverless size limits. Try removing a large file or switch to 'Analyze Separately'."
        : `Server returned an unexpected response (HTTP ${res.status}). Please try again.`
    );
  }

  if (!res.ok || !data.tender) {
    throw new Error(data.error || `Analysis failed (HTTP ${res.status}).`);
  }

  return data.tender;
}
