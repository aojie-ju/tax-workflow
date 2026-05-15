// src/sanitize.ts
// Strips sensitive PII fields from objects passed to / returned from Claude.
//
// Threat model: every MCP tool output flows back to Claude's context. Even though
// each handler currently projects only safe fields, a future handler could accidentally
// echo raw taxpayer data. sanitizeForClaude is a defense-in-depth layer applied at
// the index.ts boundary so that *any* object handed back to Claude is scrubbed of
// known-sensitive keys.

const TOP_LEVEL_SENSITIVE = new Set([
  "ssn",
  "date_of_birth",
  "bank_account",
  "prior_year_agi",
  "spouse_ssn",
  "spouse_date_of_birth",
  "spouse_first_name",
  "spouse_last_name",
  "address",
  "phone",
  "email",
]);

const W2_SENSITIVE = new Set(["employer_ein"]);
const NEC_SENSITIVE = new Set(["payer_ein"]);
const DEPENDENT_SENSITIVE = new Set(["ssn", "date_of_birth"]);
const CHILD_CREDIT_SENSITIVE = new Set(["ssn", "date_of_birth"]);
const CHILD_CARE_SENSITIVE = new Set(["provider_ein"]);

type AnyRecord = Record<string, unknown>;

function omitKeys(obj: AnyRecord, keys: Set<string>): AnyRecord {
  const out: AnyRecord = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!keys.has(k)) out[k] = v;
  }
  return out;
}

function isRecord(v: unknown): v is AnyRecord {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Returns a copy of `data` with sensitive fields removed at every known location:
 *   - Top-level: ssn, date_of_birth, bank_account, prior_year_agi, address,
 *                phone, email, spouse_ssn, spouse_date_of_birth, spouse names
 *   - dependents[]: ssn, date_of_birth
 *   - income.w2[]: employer_ein
 *   - income["1099_nec"][]: payer_ein
 *   - credits.children[]: ssn, date_of_birth
 *   - credits.child_care: provider_ein
 *
 * Safe to call on any object — keys that don't exist are simply ignored.
 */
export function sanitizeForClaude(data: AnyRecord): AnyRecord {
  const result = omitKeys(data, TOP_LEVEL_SENSITIVE);

  // dependents[]
  if (Array.isArray(result.dependents)) {
    result.dependents = result.dependents.map((d) =>
      isRecord(d) ? omitKeys(d, DEPENDENT_SENSITIVE) : d,
    );
  }

  // income.*
  if (isRecord(result.income)) {
    const income: AnyRecord = { ...result.income };

    if (Array.isArray(income.w2)) {
      income.w2 = income.w2.map((e) =>
        isRecord(e) ? omitKeys(e, W2_SENSITIVE) : e,
      );
    }
    if (Array.isArray(income["1099_nec"])) {
      income["1099_nec"] = (income["1099_nec"] as unknown[]).map((e) =>
        isRecord(e) ? omitKeys(e, NEC_SENSITIVE) : e,
      );
    }
    result.income = income;
  }

  // credits.children[] and credits.child_care
  if (isRecord(result.credits)) {
    const credits: AnyRecord = { ...result.credits };

    if (Array.isArray(credits.children)) {
      credits.children = credits.children.map((c) =>
        isRecord(c) ? omitKeys(c, CHILD_CREDIT_SENSITIVE) : c,
      );
    }
    if (isRecord(credits.child_care)) {
      credits.child_care = omitKeys(credits.child_care, CHILD_CARE_SENSITIVE);
    }
    result.credits = credits;
  }

  return result;
}

/**
 * Keys that should never appear at the top level of any MCP tool response.
 * Used by assertSafeForClaude as a runtime guardrail.
 */
const FORBIDDEN_RESPONSE_KEYS = new Set([
  "ssn",
  "date_of_birth",
  "bank_account",
  "spouse_ssn",
  "spouse_date_of_birth",
  "employer_ein",
  "payer_ein",
  "provider_ein",
  "routing_number",
  "account_number",
]);

/**
 * Throws if any FORBIDDEN_RESPONSE_KEYS appear anywhere in `obj` (recursively).
 * Use at the MCP boundary to catch future regressions where a handler returns
 * raw taxpayer data instead of a projected response.
 */
export function assertSafeForClaude(obj: unknown, path = "$"): void {
  if (obj === null || obj === undefined) return;
  if (Array.isArray(obj)) {
    obj.forEach((item, i) => assertSafeForClaude(item, `${path}[${i}]`));
    return;
  }
  if (typeof obj !== "object") return;
  for (const [k, v] of Object.entries(obj as AnyRecord)) {
    if (FORBIDDEN_RESPONSE_KEYS.has(k)) {
      throw new Error(
        `PII leak guard: forbidden key "${k}" found at ${path}.${k}. ` +
          `Tool handler must project safe fields, not return raw taxpayer data.`,
      );
    }
    assertSafeForClaude(v, `${path}.${k}`);
  }
}
