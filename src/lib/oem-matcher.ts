import {
  OemCategory,
  OemMatchResult,
  OemMatchTier,
  OemProduct,
  OemProfile,
} from "@/types/oem";
import { Tender, TenderDomain } from "@/types/tender";

const DOMAIN_TO_CATEGORIES: Record<TenderDomain, OemCategory[]> = {
  "Cybersecurity & SOC": ["Cybersecurity/NGFW", "Cloud/SIEM", "IT Infra & Endpoints"],
  "Network & Firewall": ["Networking Switches", "Cybersecurity/NGFW"],
  "CCTV & Surveillance": ["CCTV & Surveillance", "Networking Switches"],
  "Cloud & Data Center": ["Servers & Storage", "Cloud/SIEM", "Networking Switches"],
  "IT Infra & SI": ["IT Infra & Endpoints", "Networking Switches", "Servers & Storage"],
  "e-Governance & Software": ["IT Infra & Endpoints", "Cloud/SIEM"],
};

const STOP_WORDS = new Set([
  "with",
  "and",
  "for",
  "the",
  "from",
  "plus",
  "dual",
  "year",
  "years",
  "support",
  "system",
  "systems",
  "compliant",
  "compatible",
  "supply",
  "setup",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

function mapTenderCertToOem(cert: string): string | null {
  const c = cert.toLowerCase();
  if (c.includes("stqc")) return "STQC";
  if (c.includes("9001")) return "ISO 9001";
  if (c.includes("27001")) return "ISO 27001";
  if (c.includes("tec") || c.includes("mtcte")) return "TEC/MTCTE";
  return null;
}

export function evaluateOemTenderMatch(
  tender: Tender,
  oem: OemProfile
): OemMatchResult {
  const req = tender.requirements;
  const preferredCats = DOMAIN_TO_CATEGORIES[tender.domain] ?? [];

  const tenderCorpusTokens = new Set(
    tokenize(
      [
        tender.title,
        tender.briefSynopsis,
        tender.aiSummary,
        ...tender.boq.map((b) => `${b.itemName} ${b.specSummary}`),
      ].join(" ")
    )
  );

  const matchedProducts: OemProduct[] = [];
  const matchedBoqSet = new Set<string>();
  let bestProductTokenRatio = 0;
  let hasCategoryMatch = false;

  for (const product of oem.products) {
    const catMatch = preferredCats.includes(product.category);
    const prodTokens = tokenize(
      `${product.modelName} ${product.category} ${product.keySpecs.join(" ")}`
    );
    const hits = prodTokens.filter((tok) => tenderCorpusTokens.has(tok));
    const ratio = prodTokens.length > 0 ? hits.length / Math.min(6, prodTokens.length) : 0;

    // Also match individual BOQ lines
    let boqHitForProduct = false;
    for (const boqItem of tender.boq) {
      const boqTokens = new Set(
        tokenize(`${boqItem.itemName} ${boqItem.specSummary}`)
      );
      const overlap = prodTokens.filter((tok) => boqTokens.has(tok));
      if (overlap.length >= 2 || (catMatch && overlap.length >= 1)) {
        matchedBoqSet.add(boqItem.itemName);
        boqHitForProduct = true;
      }
    }

    if (catMatch) hasCategoryMatch = true;
    if (ratio > bestProductTokenRatio) bestProductTokenRatio = ratio;

    if (boqHitForProduct || hits.length >= 2 || (catMatch && hits.length >= 1)) {
      matchedProducts.push(product);
    }
  }

  // 1. BOQ & Spec Overlap Score (0-55 pts)
  let specScore = 0;
  if (matchedProducts.length > 0) {
    specScore += 22;
    specScore += Math.min(20, matchedBoqSet.size * 10);
    specScore += Math.min(13, Math.round(bestProductTokenRatio * 15));
  } else if (hasCategoryMatch) {
    specScore += 18;
  }

  // 2. MII & Certifications Match (0-25 pts)
  let certScore = 15;
  const certificationGaps: string[] = [];

  for (const reqCert of req.mandatoryCerts) {
    const mapped = mapTenderCertToOem(reqCert);
    if (mapped && !oem.certifications.includes(mapped as OemProfile["certifications"][number])) {
      certificationGaps.push(`Missing ${reqCert} (${mapped})`);
      certScore -= 6;
    }
  }
  if (req.requiresCertInEmpanelment) {
    certificationGaps.push("Requires CERT-In Security Audit Empanelment");
    certScore -= 10;
  }

  if (req.requiresClassILocalContent) {
    const hasClassIProd =
      oem.miiClass === "Class-I" &&
      (matchedProducts.length === 0 ||
        matchedProducts.some((p) => p.miiLocalContentPct >= 50));
    if (hasClassIProd) {
      certScore += 10;
    } else {
      certificationGaps.push("Requires Class-I Local Content (≥50%)");
      certScore -= 8;
    }
  } else {
    certScore += 10;
  }
  certScore = Math.max(0, Math.min(25, certScore));

  // 3. OEM Pathway Relevance (0-20 pts)
  const mafRequired =
    req.acceptedOems.length > 0 ||
    req.oemMafSupported ||
    tender.clauses.some((c) => /\bMAF\b|manufacturer authorization/i.test(c.excerpt));

  let pathwayScore = 10;
  if (req.oemOnlyTender) {
    pathwayScore = 20;
  } else if (req.oemMafSupported || mafRequired) {
    pathwayScore = 18;
  } else if (tender.boq.some((b) => b.category === "Hardware")) {
    pathwayScore = 14;
  }

  // Brand mention bonus if OEM name is listed in acceptedOems
  const brandListed = req.acceptedOems.some((brand) =>
    oem.legalName.toLowerCase().includes(brand.toLowerCase())
  );
  if (brandListed) {
    pathwayScore = 20;
  }

  const rawTotal = specScore + certScore + pathwayScore;
  const matchScore = Math.max(5, Math.min(98, rawTotal));

  const matchTier: OemMatchTier =
    matchScore >= 75
      ? "Strong Match"
      : matchScore >= 40
        ? "Partial Match"
        : "Low Match";

  const matchedBoqItems = Array.from(matchedBoqSet);
  const summaryReason =
    matchedProducts.length > 0
      ? `Matches ${matchedProducts.length} catalog product(s) (${matchedProducts
          .map((p) => p.modelName)
          .join(", ")})${
          mafRequired
            ? "; MAF / OEM authorization pathway active."
            : req.oemOnlyTender
              ? "; Direct OEM participation tender."
              : "."
        }`
      : hasCategoryMatch
        ? `Category alignment in ${tender.domain}, but specific BOQ line specs require verification.`
        : `Low overlap with ${oem.legalName}'s current product lines.`;

  return {
    tenderId: tender.id,
    matchScore,
    matchTier,
    matchedProducts,
    matchedBoqItems,
    certificationGaps,
    mafRequired: mafRequired || req.oemOnlyTender,
    summaryReason,
  };
}
