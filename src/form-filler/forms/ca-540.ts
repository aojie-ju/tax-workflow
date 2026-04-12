import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

// California standard deductions (2025)
const CA_STD_DEDUCTION_SINGLE = 5540;
const CA_STD_DEDUCTION_MFJ = 11080;

export const mapCA540: FormMapper = (data, federalResult, stateResults) => {
  const caResult = stateResults.find((s) => s.state === "CA");

  const caAGI = caResult?.state_agi ?? federalResult.agi;
  const caTaxableIncome = caResult?.state_taxable_income ?? caAGI;
  const caTax = caResult?.state_tax ?? 0;
  const caCredits = caResult?.state_credits ?? 0;
  const caTaxAfterCredits = caResult?.state_tax_after_credits ?? caTax;
  const caWithheld = caResult?.state_withheld ?? 0;
  const caRefundOrOwed = caResult?.state_refund_or_owed ?? caWithheld - caTaxAfterCredits;
  const caRefundAmt = caRefundOrOwed > 0 ? caRefundOrOwed : 0;
  const caOwedAmt = caRefundOrOwed < 0 ? Math.abs(caRefundOrOwed) : 0;

  const isMFJ = data.filing_status === "married_filing_jointly";
  const caStdDeduction = isMFJ ? CA_STD_DEDUCTION_MFJ : CA_STD_DEDUCTION_SINGLE;
  const caDeductibleIncome = Math.max(0, caAGI - caStdDeduction);

  // Filing status radio value: 1=Single, 2=MFJ, 3=MFS, 4=HoH, 5=QSS
  const filingStatusMap: Record<string, string> = {
    single: "1",
    married_filing_jointly: "2",
    married_filing_separately: "3",
    head_of_household: "4",
    qualifying_surviving_spouse: "5",
  };
  const filingStatusValue = filingStatusMap[data.filing_status] ?? "1";

  // Parse name parts
  const nameParts = data.first_name.split(" ");
  const firstName = nameParts[0] ?? data.first_name;
  const middleInitial = nameParts[1] ? nameParts[1][0] : "";

  // SSN split: CA form uses three parts of SSN
  const ssnClean = data.ssn.replace(/[-\s]/g, "");
  const ssn1 = ssnClean.slice(0, 3);
  const ssn2 = ssnClean.slice(3, 5);
  const ssn3 = ssnClean.slice(5, 9);

  return {
    formId: "ca-540",
    fields: {
      // ── Page 1: Personal Information ──────────────────────────────────────
      // Filing status radio group
      "540_form_1036 RB": filingStatusValue,

      // Name fields (1003=first, 1004=middle initial, 1005=last)
      "540_form_1003": firstName,
      "540_form_1004": middleInitial,
      "540_form_1005": data.last_name,

      // SSN fields (three parts)
      "540_form_1006": ssn1,
      "540_form_1007": ssn2,
      "540_form_1008": ssn3,

      // Address fields
      "540_form_1010": data.address.street,
      "540_form_1011": data.address.city,
      "540_form_1012": data.address.state,
      "540_form_1013": data.address.zip,

      // ── Page 2: Income ─────────────────────────────────────────────────────
      // Wages (line 7 on CA 540 = federal wages)
      "540_form_2003": fmt(data.income.w2.reduce((s, w) => s + w.wages, 0)),

      // CA AGI (approximately = federal AGI for most filers)
      "540_form_2043": fmt(caAGI),

      // ── Page 3: Deductions and CA taxable income ────────────────────────────
      // Standard deduction
      "540_form_3003": fmt(caStdDeduction),

      // CA taxable income (AGI - deduction)
      "540_form_3007": fmt(caDeductibleIncome),

      // ── Page 4: Tax computation ────────────────────────────────────────────
      // CA tax (line 31)
      "540_form_4003": fmt(caTax),

      // CA credits
      "540_form_4006": fmt(caCredits),

      // CA tax after credits (net tax)
      "540_form_4009": fmt(caTaxAfterCredits),

      // ── Page 5: Withholding and payments ──────────────────────────────────
      // CA state income tax withheld
      "540_form_5003": fmt(caWithheld),

      // Total payments
      "540_form_5008": fmt(caWithheld),

      // ── Page 6: Refund or amount owed ──────────────────────────────────────
      // Overpayment / refund
      "540_form_6001": fmt(caRefundAmt),
      // Amount you owe
      "540_form_6002": fmt(caOwedAmt),
    },
  };
};
