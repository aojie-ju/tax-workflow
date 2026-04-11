// src/sanitize.ts
// Strips sensitive PII fields before passing taxpayer data to Claude.

const TOP_LEVEL_SENSITIVE = new Set(["ssn", "date_of_birth", "bank_account"]);
const W2_SENSITIVE = new Set(["employer_ein"]);

type AnyRecord = Record<string, unknown>;

/**
 * Returns a deep-cloned copy of `data` with sensitive fields removed:
 *   - Top-level: ssn, date_of_birth, bank_account
 *   - income.w2[].employer_ein
 */
export function sanitizeForClaude(data: AnyRecord): AnyRecord {
  // Shallow-clone top level and remove sensitive keys
  const result: AnyRecord = {};
  for (const [key, value] of Object.entries(data)) {
    if (TOP_LEVEL_SENSITIVE.has(key)) continue;
    result[key] = value;
  }

  // Strip employer_ein from income.w2 entries if present
  if (
    result.income !== undefined &&
    result.income !== null &&
    typeof result.income === "object"
  ) {
    const income = result.income as AnyRecord;
    if (Array.isArray(income.w2)) {
      income.w2 = income.w2.map((entry: AnyRecord) => {
        const cleaned: AnyRecord = {};
        for (const [k, v] of Object.entries(entry)) {
          if (!W2_SENSITIVE.has(k)) cleaned[k] = v;
        }
        return cleaned;
      });
      // Write back the mutated income object as a new object
      result.income = { ...income };
    }
  }

  return result;
}
