import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm1040: FormMapper = (data, federalResult) => {
  const { income, deductions, filing_status } = data;

  // ── Income components ──────────────────────────────────────────────────────
  const wages = income.w2.reduce((sum, w) => sum + w.wages, 0);
  const interest = income["1099_int"].reduce((sum, f) => sum + f.amount, 0);
  const dividends = income["1099_div"].reduce((sum, f) => sum + f.ordinary, 0);
  const qualifiedDividends = income["1099_div"].reduce(
    (sum, f) => sum + (f.qualified ?? 0),
    0,
  );
  const capitalGains = income["1099_b"].reduce(
    (sum, f) => sum + (f.proceeds - f.cost_basis),
    0,
  );

  // ── Withholding ────────────────────────────────────────────────────────────
  const w2Withholding = income.w2.reduce((sum, w) => sum + w.federal_withheld, 0);

  // ── Adjustments (above-the-line deductions shown on Schedule 1 Part II) ───
  const hsaDeduction = deductions.hsa_contributions ?? 0;
  const studentLoanDeduction = Math.min(deductions.student_loan_interest ?? 0, 2500);
  const educatorDeduction = Math.min(deductions.educator_expenses ?? 0, 300);
  const aboveTheLineDeductions = hsaDeduction + studentLoanDeduction + educatorDeduction;

  // ── Filing status checkboxes ───────────────────────────────────────────────
  // c1_1=Single, c1_2=MFJ, c1_3=MFS, c1_4=HoH  (Page1 top)
  // c1_5, c1_6, c1_7 = QSS and standard deduction checkboxes near top header
  const isSingle = filing_status === "single";
  const isMFJ = filing_status === "married_filing_jointly";
  const isMFS = filing_status === "married_filing_separately";
  const isHoH = filing_status === "head_of_household";
  const isQSS = filing_status === "qualifying_surviving_spouse";

  // ── Refund vs owed ─────────────────────────────────────────────────────────
  const refundOrOwed = federalResult.refund_or_owed;
  const refundAmt = refundOrOwed > 0 ? refundOrOwed : 0;
  const owedAmt = refundOrOwed < 0 ? Math.abs(refundOrOwed) : 0;

  const fields: Record<string, string | boolean | number> = {
    // ── Header / Personal Information ────────────────────────────────────────
    // f1_01 = first name (and middle initial), f1_02 = last name, f1_03 = SSN
    "topmostSubform[0].Page1[0].f1_01[0]": data.first_name,
    "topmostSubform[0].Page1[0].f1_02[0]": data.last_name,
    "topmostSubform[0].Page1[0].f1_03[0]": data.ssn,

    // Filing status checkboxes (c1_1..c1_3 are the first 3, c1_4 is HoH)
    // Based on IRS 1040 layout: Single, MFJ, MFS, HoH, QSS
    "topmostSubform[0].Page1[0].c1_1[0]": isSingle,
    "topmostSubform[0].Page1[0].c1_2[0]": isMFJ,
    "topmostSubform[0].Page1[0].c1_3[0]": isMFS,
    "topmostSubform[0].Page1[0].c1_4[0]": isHoH || isQSS,

    // f1_04 = spouse SSN (if MFJ/MFS), f1_05 = spouse first name, f1_06 = spouse last name
    ...(data.spouse_ssn
      ? { "topmostSubform[0].Page1[0].f1_04[0]": data.spouse_ssn }
      : {}),
    ...(data.spouse_first_name
      ? { "topmostSubform[0].Page1[0].f1_05[0]": data.spouse_first_name }
      : {}),
    ...(data.spouse_last_name
      ? { "topmostSubform[0].Page1[0].f1_06[0]": data.spouse_last_name }
      : {}),

    // Address fields (f1_20..f1_27 inside Address_ReadOrder)
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_20[0]": data.address.street,
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_22[0]": data.address.city,
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_23[0]": data.address.state,
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_24[0]": data.address.zip,

    // ── Income (Page 1, fields f1_47 onwards) ────────────────────────────────
    // Line 1a: W-2 wages
    "topmostSubform[0].Page1[0].f1_47[0]": fmt(wages),
    // Line 1z: Total wages (same as 1a when no adjustments)
    "topmostSubform[0].Page1[0].f1_55[0]": fmt(wages),
    // Line 2b: Taxable interest
    "topmostSubform[0].Page1[0].f1_57[0]": fmt(interest),
    // Line 3a: Qualified dividends
    "topmostSubform[0].Page1[0].f1_58[0]": fmt(qualifiedDividends),
    // Line 3b: Ordinary dividends
    "topmostSubform[0].Page1[0].f1_59[0]": fmt(dividends),
    // Line 7: Capital gain or (loss)
    "topmostSubform[0].Page1[0].f1_67[0]": fmt(capitalGains),
    // Line 8: Other income from Schedule 1, Part I
    "topmostSubform[0].Page1[0].f1_68[0]": "0",
    // Line 9: Total income (add lines 1z, 2b, 3b, 4b, 5b, 6b, 7, 8)
    "topmostSubform[0].Page1[0].f1_69[0]": fmt(
      wages + interest + dividends + capitalGains,
    ),
    // Line 10: Adjustments to income from Schedule 1, Part II
    "topmostSubform[0].Page1[0].f1_70[0]": fmt(aboveTheLineDeductions),
    // Line 11: AGI
    "topmostSubform[0].Page1[0].f1_71[0]": fmt(federalResult.agi),
    // Line 12: Standard or itemized deduction
    "topmostSubform[0].Page1[0].f1_72[0]": fmt(federalResult.deduction_used),
    // Line 13: Qualified business income deduction (not implemented, set 0)
    "topmostSubform[0].Page1[0].f1_73[0]": "0",
    // Line 14: Add lines 12 + 13
    "topmostSubform[0].Page1[0].f1_74[0]": fmt(federalResult.deduction_used),
    // Line 15: Taxable income
    "topmostSubform[0].Page1[0].f1_75[0]": fmt(federalResult.taxable_income),

    // ── Page 2: Tax and Payments ──────────────────────────────────────────────
    // f2_01: Name on Page 2
    "topmostSubform[0].Page2[0].f2_01[0]": `${data.first_name} ${data.last_name}`,
    // f2_22: SSN on Page 2
    "topmostSubform[0].Page2[0].SSN_ReadOrder[0].f2_22[0]": data.ssn,

    // Line 16: Tax
    "topmostSubform[0].Page2[0].f2_02[0]": fmt(federalResult.bracket_tax),
    // Line 17: Alternative minimum tax (not implemented)
    "topmostSubform[0].Page2[0].f2_03[0]": "0",
    // Line 18: From Schedule 2, line 2 (excess premium tax credit)
    "topmostSubform[0].Page2[0].f2_04[0]": "0",
    // Line 19: Add lines 16 + 17 + 18
    "topmostSubform[0].Page2[0].f2_05[0]": fmt(federalResult.bracket_tax),
    // Line 20: From Schedule 3, line 8 (nonrefundable credits)
    "topmostSubform[0].Page2[0].f2_06[0]": fmt(federalResult.credits_applied),
    // Line 22: Subtract line 21 from line 19 (if zero or less, enter -0-)
    "topmostSubform[0].Page2[0].f2_08[0]": fmt(federalResult.total_tax),
    // Line 23: Other taxes (Sch 2)
    "topmostSubform[0].Page2[0].f2_09[0]": "0",
    // Line 24: Total tax
    "topmostSubform[0].Page2[0].f2_10[0]": fmt(federalResult.total_tax),

    // Line 25a: W-2 federal income tax withheld
    "topmostSubform[0].Page2[0].f2_11[0]": fmt(w2Withholding),
    // Line 27: Earned income credit (not implemented)
    "topmostSubform[0].Page2[0].f2_15[0]": "0",
    // Line 33: Total payments
    "topmostSubform[0].Page2[0].f2_23[0]": fmt(federalResult.total_withheld),

    // Line 34: If line 33 > 24 — refund
    ...(refundAmt > 0
      ? {
          "topmostSubform[0].Page2[0].f2_28[0]": fmt(refundAmt),
          // Line 35a: Amount of line 34 you want refunded
          "topmostSubform[0].Page2[0].f2_29[0]": fmt(refundAmt),
        }
      : {}),

    // Line 37: Amount owed
    ...(owedAmt > 0
      ? { "topmostSubform[0].Page2[0].f2_34[0]": fmt(owedAmt) }
      : {}),
  };

  return { formId: "f1040", fields };
};
