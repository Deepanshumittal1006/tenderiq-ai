const FORMULA_PREFIX_RE = /^[\t\r ]*[=+\-@]|^[\t\r]/;

/**
 * Neutralizes CSV/Excel formula injection (DDE / CWE-1236) by prefixing
 * potentially executable formula cells with a leading apostrophe (').
 */
export function neutralizeFormulaInjection(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeSafeCsvCell(
  value: string | number | null | undefined
): string {
  const safe = neutralizeFormulaInjection(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
