import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

// NY standard deductions (2025)
const NY_STD_DEDUCTION_SINGLE = 8500;
const NY_STD_DEDUCTION_MFJ = 17150;
const NY_STD_DEDUCTION_HOH = 11800;

export const mapNYIT201: FormMapper = (data, federalResult, stateResults, nraResult) => {
  const nyResult = stateResults.find((s) => s.state === "NY");

  const nyAGI = nyResult?.state_agi ?? federalResult.agi;
  const nyTaxableIncome = nyResult?.state_taxable_income ?? nyAGI;
  const nyTax = nyResult?.state_tax ?? 0;
  const nyCredits = nyResult?.state_credits ?? 0;
  const nyTaxAfterCredits = nyResult?.state_tax_after_credits ?? nyTax;
  const nyWithheld = nyResult?.state_withheld ?? 0;
  const nyRefundOrOwed = nyResult?.state_refund_or_owed ?? nyWithheld - nyTaxAfterCredits;
  const nyRefundAmt = nyRefundOrOwed > 0 ? nyRefundOrOwed : 0;
  const nyOwedAmt = nyRefundOrOwed < 0 ? Math.abs(nyRefundOrOwed) : 0;

  // Standard deduction based on filing status
  const stdDeductionMap: Record<string, number> = {
    single: NY_STD_DEDUCTION_SINGLE,
    married_filing_jointly: NY_STD_DEDUCTION_MFJ,
    married_filing_separately: NY_STD_DEDUCTION_SINGLE,
    head_of_household: NY_STD_DEDUCTION_HOH,
    qualifying_surviving_spouse: NY_STD_DEDUCTION_MFJ,
  };
  const nyStdDeduction = stdDeductionMap[data.filing_status] ?? NY_STD_DEDUCTION_SINGLE;

  // NYC tax check: look for NYC mention in notes
  const hasNYC = nyResult?.notes?.some((n) => n.toLowerCase().includes("nyc")) ?? false;
  const nycTax = hasNYC ? Math.round(nyTax * 0.35) : 0; // rough NYC portion estimate

  // Wages
  const wages = data.income.w2.reduce((s, w) => s + w.wages, 0);
  const nyWithheldW2 = data.income.w2.reduce((s, w) => s + (w.state_withheld ?? 0), 0);

  // Name parts
  const nameParts = data.first_name.split(" ");
  const tpFirstName = nameParts[0] ?? data.first_name;
  const tpMI = nameParts[1] ? nameParts[1][0] : "";

  return {
    formId: "ny-it201",
    fields: {
      // ── Personal information ───────────────────────────────────────────────
      "TP_first_name": tpFirstName,
      "TP_MI": tpMI,
      "TP_last_name": data.last_name,
      "TP_SSN": data.ssn,

      // Mailing address
      "TP_mail_address": data.address.street,
      "TP_mail_city": data.address.city,
      "TP_mail_state": data.address.state,
      "TP_mail_zip": data.address.zip,

      // ── Income ─────────────────────────────────────────────────────────────
      // Line 1: wages, salaries, tips
      "Line1": fmt(wages),

      // Line 19: NY AGI (federal AGI with NY modifications)
      "Line19": fmt(nyAGI),

      // Line 34: NY standard deduction
      "Line34": fmt(nyStdDeduction),

      // Line 35: NY taxable income (AGI - deduction)
      "Line35": fmt(nyTaxableIncome),

      // ── Tax ────────────────────────────────────────────────────────────────
      // Line 38: NY state tax
      "Line38": fmt(nyTax),

      // Line 46: NY tax after credits
      "Line46": fmt(nyTaxAfterCredits),

      // NYC tax (if applicable)
      ...(hasNYC
        ? {
            "F1_NYC": fmt(nycTax),
            "F2_NYC": fmt(nycTax),
          }
        : {}),

      // ── Withholding ────────────────────────────────────────────────────────
      // Line 62: NY state income tax withheld
      "Line62": fmt(nyWithheld > 0 ? nyWithheld : nyWithheldW2),

      // Line 72: total payments
      "Line72": fmt(nyWithheld > 0 ? nyWithheld : nyWithheldW2),

      // ── Refund or amount owed ──────────────────────────────────────────────
      // Line 76: overpayment / refund
      "Line76": fmt(nyRefundAmt),
      // Line 77: amount to be refunded to you
      "Line77": fmt(nyRefundAmt),
      // Line 78: amount you owe
      "Line78": fmt(nyOwedAmt),
    },
  };
};
