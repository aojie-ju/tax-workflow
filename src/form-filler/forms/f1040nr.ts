import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm1040NR: FormMapper = (data, _federalResult, _stateResults, nraResult) => {
  const usSourced = nraResult?.us_sourced_income ?? 0;
  const treatyExemption = nraResult?.treaty_exemption ?? 0;
  const taxableIncome = nraResult?.taxable_income ?? 0;
  const tax = nraResult?.tax ?? 0;
  const totalWithheld = nraResult?.total_withheld ?? 0;
  const refundOrOwed = nraResult?.refund_or_owed ?? 0;
  const refundAmt = refundOrOwed > 0 ? refundOrOwed : 0;
  const owedAmt = refundOrOwed < 0 ? Math.abs(refundOrOwed) : 0;

  const isSingle = data.filing_status === "single";
  const isMFS = data.filing_status === "married_filing_separately";

  // Wages from W-2 (US-sourced)
  const wages = data.income.w2.reduce((sum, w) => sum + w.wages, 0);
  const w2Withholding = data.income.w2.reduce((sum, w) => sum + w.federal_withheld, 0);

  return {
    formId: "f1040nr",
    fields: {
      // ── Personal Information (Page 1) ───────────────────────────────────────
      // f1_01 = first name, f1_02 = last name, f1_03 = SSN
      "topmostSubform[0].Page1[0].f1_01[0]": data.first_name,
      "topmostSubform[0].Page1[0].f1_02[0]": data.last_name,
      "topmostSubform[0].Page1[0].f1_03[0]": data.ssn,

      // f1_04 = country of citizenship / tax residence
      "topmostSubform[0].Page1[0].f1_04[0]": data.country_of_tax_residence ?? "",

      // f1_05 = visa type
      "topmostSubform[0].Page1[0].f1_05[0]": data.visa_type ?? "",

      // f1_06 = address street
      "topmostSubform[0].Page1[0].f1_06[0]": data.address.street,
      // f1_07 = city, f1_08 = state, f1_09 = zip
      "topmostSubform[0].Page1[0].f1_07[0]": data.address.city,
      "topmostSubform[0].Page1[0].f1_08[0]": data.address.state,
      "topmostSubform[0].Page1[0].f1_09[0]": data.address.zip,

      // ── Filing status (NRA: single or MFS only) ─────────────────────────────
      // c1_1[0] = Single, c1_2[0] = MFS
      "topmostSubform[0].Page1[0].c1_1[0]": isSingle,
      "topmostSubform[0].Page1[0].c1_2[0]": isMFS,

      // ── Income (US-sourced only) ────────────────────────────────────────────
      // f1_42 = wages (line 1a)
      "topmostSubform[0].Page1[0].f1_42[0]": fmt(wages),
      // f1_43 = total wages (line 1z)
      "topmostSubform[0].Page1[0].f1_43[0]": fmt(wages),
      // f1_44 = total US-sourced income
      "topmostSubform[0].Page1[0].f1_44[0]": fmt(usSourced),

      // ── Treaty exemption ───────────────────────────────────────────────────
      // f1_45 = treaty exemption amount (no standard deduction for NRA)
      "topmostSubform[0].Page1[0].f1_45[0]": fmt(treatyExemption),

      // ── Taxable income (no standard deduction) ─────────────────────────────
      // f1_50 = taxable income
      "topmostSubform[0].Page1[0].f1_50[0]": fmt(taxableIncome),

      // ── Tax ────────────────────────────────────────────────────────────────
      // f1_56 = tax
      "topmostSubform[0].Page1[0].f1_56[0]": fmt(tax),

      // ── Page 2: Withholding and refund/owed ────────────────────────────────
      // f2_21 = federal tax withheld (W-2)
      "topmostSubform[0].Page2[0].Line25_ReadOrder[0].f2_21[0]": fmt(w2Withholding),
      // f2_22 = total withholding
      "topmostSubform[0].Page2[0].f2_22[0]": fmt(totalWithheld),
      // f2_37 = refund amount
      "topmostSubform[0].Page2[0].f2_37[0]": fmt(refundAmt),
      // f2_40 = amount owed
      "topmostSubform[0].Page2[0].f2_40[0]": fmt(owedAmt),
    },
  };
};
