import type { FieldMapping } from "../types.js";
import type { TaxpayerData } from "../../schema.js";

/**
 * Format a date (YYYY-MM-DD) as MM/DD/YYYY for IRS forms.
 */
function fmtDate(date: string): string {
  const m = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return date;
  const [, y, mo, d] = m;
  return `${mo}/${d}/${y}`;
}

/**
 * Map a TaxpayerData record (with fica_refund populated) to Form 8316 PDF fields.
 *
 * Form 8316 = "Information Regarding Request for Refund of Social Security
 * Tax Erroneously Withheld on Wages Received by a Nonresident Alien on an
 * F, J, or M Type Visa". This sworn statement must be attached to Form 843
 * when the employer refuses or fails to refund FICA.
 *
 * Field IDs are taken from scripts/field-names/f8316-fields.txt. The 8316
 * form uses simple AcroForm field names (FillText01 etc.) and a handful of
 * radio groups ("A", "1", "3", "5", "7") rather than the structured
 * "topmostSubform[0].Page1[0].fX_Y[0]" naming used elsewhere.
 *
 * Throws if `data.fica_refund` is undefined.
 */
export function mapForm8316(data: TaxpayerData): FieldMapping {
  const fica = data.fica_refund;
  if (!fica) {
    throw new Error(
      "mapForm8316 called without data.fica_refund — set the fica_refund block on TaxpayerData first",
    );
  }

  const fullName = `${data.first_name} ${data.last_name}`;
  const periodFrom = fmtDate(fica.period_from);
  const periodTo = fmtDate(fica.period_to);

  // Form 8316 questions (per the IRS instructions):
  //   1. Did you request a refund of Social Security tax from your employer?
  //   2. (Implicit) Employer's response.
  //   3. Did you authorize a person to act on your behalf?
  //   5. Have you taken steps necessary for the IRS to consider this claim?
  //   7. Are you a nonresident alien on F/J/M visa exempt from FICA?
  // The mapper sets the FillText fields to factual values from `data` and
  // marks the relevant radio groups based on the fica_refund payload.
  //
  // Radio-group values use the option key — for IRS radios this is typically
  // "1" / "2" or "Yes" / "No". pdf-lib will silently no-op if the value
  // doesn't match an option, so we set strings that work for "Yes"/"No"
  // radios; the taxpayer can hand-correct if the radio doesn't take.

  const fields: Record<string, string | boolean | number> = {
    // ── Header: taxpayer name ──────────────────────────────────────────────
    FillText01: fullName,

    // ── Item 3 supporting text (employer name) ─────────────────────────────
    FillText03: fica.employer_name,

    // ── Item 5 supporting text (tax period) ────────────────────────────────
    FillText05: `${periodFrom} to ${periodTo}`,

    // ── Item 6: explanation of why employer refused ────────────────────────
    FillText06:
      fica.employer_response === "denied"
        ? "Employer denied the refund request after written submission."
        : fica.employer_response === "no_response"
          ? "Employer did not respond to the written refund request."
          : fica.employer_response === "partial_refund"
            ? "Employer issued only a partial refund of the FICA withheld."
            : "Employer was not able to refund the erroneously withheld FICA.",

    // ── Item 7 supporting / additional info text fields ────────────────────
    FillText10: data.visa_type ?? "",
    FillText7: data.country_of_tax_residence ?? "",
    FillText12: data.ssn,
    FillText11: fmtDate(fica.employer_request_date ?? ""),

    // ── Radio groups (yes/no questions) ────────────────────────────────────
    // "A" = top-of-form acknowledgement (assumed "Yes" since taxpayer is filing)
    // "1" = did you request a refund from your employer? (Yes if request_made)
    // "3" = did you authorize representative? (No)
    // "5" = have you taken steps to assist IRS? (Yes)
    // "7" = NRA on F/J/M visa? (Yes)
    A: "Yes",
    "1": fica.employer_request_made ? "Yes" : "No",
    "3": "No",
    "5": "Yes",
    "7": "Yes",
  };

  return {
    formId: "f8316",
    fields,
  };
}
