const MONTHS: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

/**
 * Parses common Indian portal date formats into YYYY-MM-DD, returning null if missing/invalid.
 * NEVER fabricates or defaults to today's date.
 */
export function parseIndianPortalDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return null;

  // YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return validateIso(Number(y), Number(m), Number(d));
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmyMatch = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2}|\d{2})\b/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    return validateIso(y, m, d);
  }

  // DD MMM YYYY or DD-MMM-YYYY or DDth MMM YYYY
  const dMonthYMatch = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?[\s,-]+([A-Za-z]{3,9})[\s,-]+(20\d{2})\b/i
  );
  if (dMonthYMatch) {
    const d = Number(dMonthYMatch[1]);
    const mStr = MONTHS[dMonthYMatch[2].toLowerCase()];
    const y = Number(dMonthYMatch[3]);
    if (mStr) return validateIso(y, Number(mStr), d);
  }

  // MMM DD, YYYY (WordPress / NeGD style)
  const monthDYMatch = text.match(
    /\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/i
  );
  if (monthDYMatch) {
    const mStr = MONTHS[monthDYMatch[1].toLowerCase()];
    const d = Number(monthDYMatch[2]);
    const y = Number(monthDYMatch[3]);
    if (mStr) return validateIso(y, Number(mStr), d);
  }

  return null;
}

function validateIso(year: number, month: number, day: number): string | null {
  if (year < 2015 || year > 2035) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}
