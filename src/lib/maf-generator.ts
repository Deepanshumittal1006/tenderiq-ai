import { MafRequest, OemProfile } from "@/types/oem";
import { Tender } from "@/types/tender";
import { formatDateIST, getTodayISTIso } from "@/lib/formatters";

export function generateMafLetterText(params: {
  oem: OemProfile;
  partnerSiName: string;
  tender: Tender | undefined;
  tenderNumber: string;
  tenderTitle: string;
  department: string;
  productsCovered: string[];
}): string {
  const {
    oem,
    partnerSiName,
    tender,
    tenderNumber,
    tenderTitle,
    department,
    productsCovered,
  } = params;

  const matchedDetails = oem.products
    .filter((p) => productsCovered.includes(p.modelName))
    .map(
      (p, i) =>
        `  ${i + 1}. Model: ${p.modelName} (${p.category}) | Local Content: ${p.miiLocalContentPct}% (${oem.miiClass}) | OEM Warranty: ${p.warrantyYears} Yrs`
    )
    .join("\n");

  const deadlineText = tender?.deadlineDate
    ? formatDateIST(tender.deadlineDate)
    : "As per RFP schedule";

  return `MANUFACTURER'S AUTHORIZATION FORM (MAF)
====================================================================
Date: ${formatDateIST(getTodayISTIso())}
Ref No: MAF/${oem.legalName.replace(/[^A-Z0-9]/gi, "").slice(0, 6).toUpperCase()}/${tenderNumber.replace(/[^a-zA-Z0-9/-]/g, "")}

To,
The Tender Inviting Authority,
${department}

Subject: Manufacturer's Authorization Form (MAF) for Tender Ref: ${tenderNumber}
Project: "${tenderTitle}" (Due Date: ${deadlineText})

Dear Sir / Madam,

We, ${oem.legalName}, having our registered headquarters at ${oem.headquarters} (Official Website: ${oem.websiteUrl || "N/A"}), being the Original Equipment Manufacturer (OEM) holding ${oem.certifications.join(", ") || "ISO Quality"} certifications and classified as a ${oem.miiClass} Local Supplier under DPIIT Public Procurement (Preference to Make in India) Order, do hereby authorize:

  Authorized Partner / System Integrator: ${partnerSiName}

to submit a bid, negotiate, and conclude the contract with you against the above-referenced tender for the following equipment/solutions manufactured and supported by us:

${matchedDetails || productsCovered.map((m, i) => `  ${i + 1}. ${m}`).join("\n")}

OEM COMMITMENT & BACK-TO-BACK WARRANTY ASSURANCE:
1. We confirm that the quoted products are genuine, non-end-of-life, and fully compliant with the technical specifications and BOQ requirements of Tender ${tenderNumber}.
2. We extend full comprehensive OEM warranty, firmware/security patches, spare-parts availability, and back-to-back SLA support for the complete contract duration through ${partnerSiName}.
3. In the event ${partnerSiName} is unable to perform warranty obligations during the support period, ${oem.legalName} undertakes to ensure uninterrupted OEM technical support as per contract terms.

Yours faithfully,

For ${oem.legalName}
Authorized OEM Signatory
Headquarters: ${oem.headquarters}
`;
}

export function generateMafLetterFromRequest(
  req: MafRequest,
  oem: OemProfile,
  tender?: Tender
): string {
  return generateMafLetterText({
    oem,
    partnerSiName: req.partnerSiName,
    tender,
    tenderNumber: req.tenderNumber,
    tenderTitle: req.tenderTitle,
    department: req.department,
    productsCovered: req.productsCovered,
  });
}
