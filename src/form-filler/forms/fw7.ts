import type { FieldMapping } from "../types.js";
import type { TaxpayerData } from "../../schema.js";

type ItinApp = TaxpayerData["itin_applications"][number];

interface ResolvedApplicant {
  first_name: string;
  last_name: string;
  date_of_birth: string;
}

/**
 * Resolve which person an ITIN application refers to.
 * - "primary"   → taxpayer
 * - "spouse"    → spouse fields
 * - "dependent" → match by dependent_name (against dependent first_name)
 */
function resolveApplicant(data: TaxpayerData, app: ItinApp): ResolvedApplicant {
  if (app.applicant_type === "primary") {
    return {
      first_name: data.first_name,
      last_name: data.last_name,
      date_of_birth: data.date_of_birth ?? "",
    };
  }
  if (app.applicant_type === "spouse") {
    return {
      first_name: data.spouse_first_name ?? "",
      last_name: data.spouse_last_name ?? "",
      date_of_birth: data.spouse_date_of_birth ?? "",
    };
  }
  // dependent
  if (!app.dependent_name) {
    throw new Error(
      `W-7 ITIN application has applicant_type='dependent' but no dependent_name specified`,
    );
  }
  const dep = data.dependents.find((d) => d.first_name === app.dependent_name);
  if (!dep) {
    throw new Error(
      `W-7 ITIN application references dependent '${app.dependent_name}' but no matching dependent found in dependents[]`,
    );
  }
  return {
    first_name: dep.first_name,
    last_name: dep.last_name,
    date_of_birth: dep.date_of_birth,
  };
}

/**
 * Format a date of birth (YYYY-MM-DD) as the W-7 expects MM/DD/YYYY.
 */
function fmtDob(dob: string): string {
  const m = dob.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dob;
  const [, y, mo, d] = m;
  return `${mo}/${d}/${y}`;
}

/**
 * Map a single ITIN application entry to PDF field values for Form W-7.
 * One W-7 PDF is produced per ITIN-needing applicant — this mapper takes one
 * entry from data.itin_applications, not the entire array.
 *
 * Field IDs are taken from scripts/field-names/fw7-fields.txt (the actual
 * pdf-lib field names of the IRS template).
 */
export function mapFormW7(data: TaxpayerData, app: ItinApp): FieldMapping {
  const applicant = resolveApplicant(data, app);

  // Reason-for-applying checkboxes (a-h)
  // Reasons (a)/(b) share field-group c1_1 (two indices); the rest are c1_2..c1_7
  // The remaining checkboxes (c1_8, c1_9) are sub-options for reason (h) /
  // additional info / "exception" sub-types — left unset by default.
  const reasonSet = new Set(app.reason_codes);

  // U.S. mailing address — fall back to taxpayer's address if not provided
  const usAddr = app.us_mailing_address ?? data.address;
  const usAddrLine1 = usAddr.street;
  const usAddrLine2 = `${usAddr.city}, ${usAddr.state} ${usAddr.zip}`;

  // Foreign address
  const fa = app.foreign_address;
  const foreignAddrLine1 = fa.street;
  const foreignAddrLine2 = [
    fa.city,
    fa.state_province ?? "",
    fa.postal_code ?? "",
    fa.country,
  ]
    .filter((s) => s.length > 0)
    .join(", ");

  const fields: Record<string, string | boolean | number> = {
    // ── Reason for applying (top of form) ──────────────────────────────────
    // (a), (b) live in c1_1[0..1]; (c)-(g) live in c1_2..c1_6; (h) in c1_7
    "topmostSubform[0].Page1[0].c1_1[0]": reasonSet.has("a"),
    "topmostSubform[0].Page1[0].c1_1[1]": reasonSet.has("b"),
    "topmostSubform[0].Page1[0].c1_2[0]": reasonSet.has("c"),
    "topmostSubform[0].Page1[0].c1_3[0]": reasonSet.has("d"),
    "topmostSubform[0].Page1[0].c1_4[0]": reasonSet.has("e"),
    "topmostSubform[0].Page1[0].c1_5[0]": reasonSet.has("f"),
    "topmostSubform[0].Page1[0].c1_6[0]": reasonSet.has("g"),
    "topmostSubform[0].Page1[0].c1_7[0]": reasonSet.has("h"),

    // ── Line 1a: Name (legal) ──────────────────────────────────────────────
    // f1_01 = first name, f1_02 = middle, f1_03 = last name (approximate)
    "topmostSubform[0].Page1[0].f1_01[0]": applicant.first_name,
    "topmostSubform[0].Page1[0].f1_02[0]": "",
    "topmostSubform[0].Page1[0].f1_03[0]": applicant.last_name,

    // ── Line 1b: Name at birth (if different) ──────────────────────────────
    "topmostSubform[0].Page1[0].f1_04[0]": applicant.first_name,
    "topmostSubform[0].Page1[0].f1_05[0]": "",
    "topmostSubform[0].Page1[0].f1_06[0]": applicant.last_name,

    // ── Line 2: U.S. mailing address ───────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_07[0]": usAddrLine1,
    "topmostSubform[0].Page1[0].f1_08[0]": usAddrLine2,

    // ── Line 3: Foreign (non-U.S.) address ─────────────────────────────────
    "topmostSubform[0].Page1[0].f1_09[0]": foreignAddrLine1,
    "topmostSubform[0].Page1[0].f1_10[0]": foreignAddrLine2,

    // ── Line 4: Birth information (date / country of birth / city/state) ───
    "topmostSubform[0].Page1[0].f1_11[0]": fmtDob(applicant.date_of_birth),
    "topmostSubform[0].Page1[0].f1_12[0]": app.country_of_citizenship,
    "topmostSubform[0].Page1[0].f1_13[0]": "",
    "topmostSubform[0].Page1[0].f1_14[0]": "",
    "topmostSubform[0].Page1[0].f1_15[0]": "",
    "topmostSubform[0].Page1[0].f1_16[0]": "",
    "topmostSubform[0].Page1[0].Line4_ReadOrder[0].f1_17[0]": "",

    // ── Line 6a: Country(ies) of citizenship ───────────────────────────────
    "topmostSubform[0].Page1[0].f1_18[0]": app.country_of_citizenship,

    // ── Line 6b: Foreign tax ID number ─────────────────────────────────────
    "topmostSubform[0].Page1[0].f1_19[0]": app.foreign_tax_id ?? "",

    // ── Line 5: Gender (left unset — c1_10[0]=male, c1_10[1]=female) ───────
    "topmostSubform[0].Page1[0].c1_10[0]": false,
    "topmostSubform[0].Page1[0].c1_10[1]": false,

    // ── Line 6c: Type of U.S. visa, number, and expiration ─────────────────
    "topmostSubform[0].Page1[0].f1_20[0]": app.visa_type ?? "",
    "topmostSubform[0].Page1[0].f1_21[0]": "",
    "topmostSubform[0].Page1[0].f1_22[0]": app.visa_expiration ?? "",

    // ── Line 6d: Identification document type (c1_11[0..3]) ────────────────
    // Default to passport when foreign_tax_id is provided (heuristic); else none
    "topmostSubform[0].Page1[0].c1_11[0]": app.foreign_tax_id !== undefined,
    "topmostSubform[0].Page1[0].c1_11[1]": false,
    "topmostSubform[0].Page1[0].c1_11[2]": false,
    "topmostSubform[0].Page1[0].c1_11[3]": false,

    // ── Line 6d details: ID number, country of issuance, dates ─────────────
    "topmostSubform[0].Page1[0].f1_23[0]": app.foreign_tax_id ?? "",
    "topmostSubform[0].Page1[0].Issued_ReadOrder[0].f1_24[0]": app.country_of_citizenship,
    "topmostSubform[0].Page1[0].Issued_ReadOrder[0].f1_25[0]": "",
    "topmostSubform[0].Page1[0].Issued_ReadOrder[0].f1_26[0]": "",
    "topmostSubform[0].Page1[0].f1_27[0]": "",

    // ── Line 6e: Previous ITIN/IRSN issued (c1_12[0]=no, c1_12[1]=yes) ─────
    "topmostSubform[0].Page1[0].c1_12[0]": true,
    "topmostSubform[0].Page1[0].c1_12[1]": false,
    "topmostSubform[0].Page1[0].ITIN[0].f1_28[0]": "",
    "topmostSubform[0].Page1[0].ITIN[0].f1_29[0]": "",
    "topmostSubform[0].Page1[0].ITIN[0].f1_30[0]": "",
    "topmostSubform[0].Page1[0].IRSN[0].f1_31[0]": "",
    "topmostSubform[0].Page1[0].IRSN[0].f1_32[0]": "",
    "topmostSubform[0].Page1[0].IRSN[0].f1_33[0]": "",

    // ── Line 6f: Name under which prior ITIN was issued (none) ─────────────
    "topmostSubform[0].Page1[0].f1_34[0]": "",
    "topmostSubform[0].Page1[0].f1_35[0]": "",
    "topmostSubform[0].Page1[0].f1_36[0]": "",

    // ── Line 6g: Name of college/university or company ─────────────────────
    "topmostSubform[0].Page1[0].f1_37[0]": "",
    "topmostSubform[0].Page1[0].f1_38[0]": "",
    "topmostSubform[0].Page1[0].f1_39[0]": "",
    "topmostSubform[0].Page1[0].f1_40[0]": "",
    "topmostSubform[0].Page1[0].f1_41[0]": "",

    // ── Sign Here block: signing-party type (self/parent/court appointed) ──
    "topmostSubform[0].Page1[0].c1_13[0]":
      app.applicant_type === "primary" || app.applicant_type === "spouse",
    "topmostSubform[0].Page1[0].c1_13[1]": app.applicant_type === "dependent",
    "topmostSubform[0].Page1[0].c1_13[2]": false,

    // ── Signer / delegate / phone — left blank for taxpayer to complete ────
    "topmostSubform[0].Page1[0].f1_42[0]":
      app.applicant_type === "dependent"
        ? `${data.first_name} ${data.last_name}`
        : `${applicant.first_name} ${applicant.last_name}`,
    "topmostSubform[0].Page1[0].f1_43[0]": "",
    "topmostSubform[0].Page1[0].f1_44[0]": data.phone ?? "",
    "topmostSubform[0].Page1[0].f1_45[0]": "",
    "topmostSubform[0].Page1[0].f1_46[0]": "",
    "topmostSubform[0].Page1[0].f1_47[0]": "",
    "topmostSubform[0].Page1[0].f1_48[0]": "",
  };

  return {
    formId: "fw7",
    fields,
  };
}
