import { savePdfBlob } from "@/lib/pdf-storage";
import { CompanyProfile, Tender } from "@/types/tender";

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

export async function uploadAndAnalyzeRfpPdf(
  file: File,
  companyProfile: CompanyProfile
): Promise<Tender> {
  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    throw new Error("Please select a valid PDF (.pdf) RFP document.");
  }

  const blobKey = `rfp-blob-${Date.now()}`;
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
      `Server returned an unexpected response (HTTP ${res.status}). Please try again.`
    );
  }

  if (!res.ok || !data.tender) {
    throw new Error(data.error || `Analysis failed (HTTP ${res.status}).`);
  }

  return data.tender;
}
