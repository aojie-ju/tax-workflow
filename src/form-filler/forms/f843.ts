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

function fmtAmount(n: number): string {
  return n.toFixed(2);
}

/**
 * Map a TaxpayerData record (with fica_refund populated) to Form 843 PDF fields.
 *
 * Form 843 = "Claim for Refund and Request for Abatement". Used here to recover
 * FICA (Social Security + Medicare) withheld in error for an F-1/J-1/M-1/Q-1
 * exempt individual still inside the IRC §3121(b)(19) window.
 *
 * Field IDs are taken from scripts/field-names/f843-fields.txt (the actual
 * pdf-lib field names of the IRS template, rev. Dec 2024).
 *
 * The text-field layout was empirically derived by filling distinct values
 * and reading the rendered PDF via pdftotext:
 *
 *   f1_1  = "Other (specify)" reason text (top of form, after checkboxes)
 *   f1_2  = Name of person requesting the refund (claimant)
 *   f1_3  = SSN
 *   f1_4  = Name of spouse (joint filer only)
 *   f1_5  = Spouse SSN (joint)
 *   f1_6  = Address (street / number)
 *   f1_7  = Amount to be refunded (line 2)         ← key load-bearing field
 *   f1_8  = Amount of abatement (line 3)
 *   f1_9  = Tax period beginning (MM/DD/YYYY)
 *   f1_10 = Tax period ending   (MM/DD/YYYY)
 *   f1_11 = Employer ID number (EIN)
 *   f1_12 = Daytime telephone number
 *   f1_13 = Name and address shown on return (if different)
 *   f1_14 = IRC section reference
 *   f1_15 = Type of return filed
 *   f1_16..f1_31 = Misc / blank for taxpayer to complete
 *
 * (Visual placement may shift between rev. years — taxpayer should review
 * the rendered PDF before mailing.)
 *
 * Throws if `data.fica_refund` is undefined.
 */
export function mapForm843(data: TaxpayerData): FieldMapping {
  const fica = data.fica_refund;
  if (!fica) {
    throw new Error(
      "mapForm843 called without data.fica_refund — set the fica_refund block on TaxpayerData first",
    );
  }

  const fullName = `${data.first_name} ${data.last_name}`;
  const total = (fica.social_security_withheld ?? 0) + (fica.medicare_withheld ?? 0);

  // Tax period: the form expects MM/DD/YYYY for "From" and "To" boxes.
  const periodFrom = fmtDate(fica.period_from);
  const periodTo = fmtDate(fica.period_to);

  const addr = data.address;
  const fullStreetCityStateZip = `${addr.street}, ${addr.city}, ${addr.state} ${addr.zip}`;

  // Reason / explanation text (long-form explanation goes on Page 2).
  const explanation =
    `Refund of FICA (Social Security + Medicare) taxes withheld in error. ` +
    `Claimant ${fullName} was a nonresident alien on ${data.visa_type ?? "F-1/J-1"} visa ` +
    `during ${periodFrom}–${periodTo} and exempt from FICA under ` +
    `IRC §3121(b)(19) / IRS Pub. 519 ch. 8. Employer ${fica.employer_name} ` +
    `(EIN ${fica.employer_ein ?? "N/A"}) ` +
    (fica.employer_request_made
      ? `was contacted in writing on ${fmtDate(fica.employer_request_date ?? "")}, ` +
        `and ${
          fica.employer_response === "denied"
            ? "denied the refund request"
            : fica.employer_response === "no_response"
              ? "did not respond"
              : "issued only a partial refund"
        }. `
      : "Per Rev. Proc. 86-22, the claimant requests refund directly from IRS. ") +
    `Form 8316 (statement of employer's denial) is attached. ` +
    `Total refund claimed: $${fmtAmount(total)} ` +
    `(SS $${fmtAmount(fica.social_security_withheld)} + Medicare $${fmtAmount(fica.medicare_withheld)}).`;

  // Brief "Other (specify)" reason; the long-form explanation goes on Page 2.
  // We also write the claimant name here so any rev. that re-numbers fields
  // still surfaces it on the first page.
  const otherReasonText = `FICA refund — exempt individual under IRC §3121(b)(19). Claimant: ${fullName}.`;

  const fields: Record<string, string | boolean | number> = {
    // ── Top of Page 1: "Other (specify)" reason text ───────────────────────
    "topmostSubform[0].Page1[0].f1_1[0]": otherReasonText,
    // ── Line 1: Name of claimant ───────────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_2[0]": fullName,
    // ── Line 1: SSN ────────────────────────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_3[0]": data.ssn,
    // ── Line 1: Name of spouse (joint) ─────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_4[0]":
      data.spouse_first_name && data.spouse_last_name
        ? `${data.spouse_first_name} ${data.spouse_last_name}`
        : "",
    // ── Line 1: Spouse SSN (joint) ─────────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_5[0]": data.spouse_ssn ?? "",
    // ── Line 1: Address (full single line — taxpayer can hand-edit) ────────
    "topmostSubform[0].Page1[0].f1_6[0]": fullStreetCityStateZip,
    // ── Line 2: Amount to be refunded ──────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_7[0]": fmtAmount(total),
    // ── Line 3: Amount of abatement (0 — this is a refund claim) ───────────
    "topmostSubform[0].Page1[0].f1_8[0]": "0.00",
    // ── Line 1: Tax period beginning ───────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_9[0]": periodFrom,
    // ── Line 1: Tax period ending ──────────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_10[0]": periodTo,
    // ── Line 1: Employer ID number (EIN) ───────────────────────────────────
    "topmostSubform[0].Page1[0].f1_11[0]": fica.employer_ein ?? "",
    // ── Line 1: Daytime telephone ──────────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_12[0]": data.phone ?? "",
    // ── Line 1: Name/address shown on return (if different) ────────────────
    "topmostSubform[0].Page1[0].f1_13[0]": fullName,
    // ── Line 4: IRC section reference ──────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_14[0]": "3101",
    // ── Line 5: Type of return filed ───────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_15[0]": "W-2",
    // ── Remaining text fields — left blank for taxpayer to complete ────────
    "topmostSubform[0].Page1[0].f1_16[0]": "",
    "topmostSubform[0].Page1[0].f1_17[0]": "",
    "topmostSubform[0].Page1[0].f1_18[0]": "",
    "topmostSubform[0].Page1[0].f1_19[0]": "",
    "topmostSubform[0].Page1[0].f1_20[0]": "",
    "topmostSubform[0].Page1[0].f1_21[0]": "",
    "topmostSubform[0].Page1[0].f1_22[0]": "",
    "topmostSubform[0].Page1[0].f1_23[0]": "",
    "topmostSubform[0].Page1[0].f1_24[0]": "",
    "topmostSubform[0].Page1[0].f1_25[0]": "",
    "topmostSubform[0].Page1[0].f1_26[0]": "",
    "topmostSubform[0].Page1[0].f1_27[0]": "",
    "topmostSubform[0].Page1[0].f1_28[0]": "",
    "topmostSubform[0].Page1[0].f1_29[0]": "",
    "topmostSubform[0].Page1[0].f1_30[0]": "",
    "topmostSubform[0].Page1[0].f1_31[0]": "",

    // ── Line 5a "Type of tax" checkboxes (c1_2..c1_8) ─────────────────────
    // c1_2[0] = Employment (the box we want for FICA)
    "topmostSubform[0].Page1[0].c1_2[0]": true,
    "topmostSubform[0].Page1[0].c1_3[0]": false,
    "topmostSubform[0].Page1[0].c1_4[0]": false,
    "topmostSubform[0].Page1[0].c1_5[0]": false,
    "topmostSubform[0].Page1[0].c1_6[0]": false,
    "topmostSubform[0].Page1[0].c1_7[0]": false,
    "topmostSubform[0].Page1[0].c1_8[0]": false,

    // ── Page 2: explanation block ──────────────────────────────────────────
    "topmostSubform[0].Page2[0].f2_1[0]": explanation,
    "topmostSubform[0].Page2[0].f2_2[0]": "",
    "topmostSubform[0].Page2[0].ExplainWhy[0].f2_3[0]": explanation,
    "topmostSubform[0].Page2[0].f2_4[0]": fullName,
    "topmostSubform[0].Page2[0].f2_5[0]": data.phone ?? "",
    "topmostSubform[0].Page2[0].f2_6[0]": "",
    "topmostSubform[0].Page2[0].f2_7[0]": "",
    "topmostSubform[0].Page2[0].f2_8[0]": "",
    "topmostSubform[0].Page2[0].f2_9[0]": "",
    "topmostSubform[0].Page2[0].f2_10[0]": "",
    "topmostSubform[0].Page2[0].f2_11[0]": "",
  };

  return {
    formId: "f843",
    fields,
  };
}
