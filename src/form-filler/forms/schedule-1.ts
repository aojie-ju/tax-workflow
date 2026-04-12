import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapSchedule1: FormMapper = (data, federalResult) => {
  const { deductions } = data;

  // ── Adjustments (Part II) ──────────────────────────────────────────────────
  // Line 11: Educator expenses (capped at $300)
  const educatorExpenses = Math.min(deductions.educator_expenses ?? 0, 300);
  // Line 17: HSA deduction
  const hsaDeduction = deductions.hsa_contributions ?? 0;
  // Line 21: Student loan interest (capped at $2,500)
  const studentLoanInterest = Math.min(deductions.student_loan_interest ?? 0, 2500);
  // Line 26: Total adjustments
  const totalAdjustments = educatorExpenses + hsaDeduction + studentLoanInterest;

  const fields: Record<string, string | boolean | number> = {
    // ── Header ────────────────────────────────────────────────────────────────
    // f1_01 = name, f1_02 = SSN (Schedule 1 Page 1)
    "topmostSubform[0].Page1[0].f1_01[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_02[0]": data.ssn,

    // ── Part I: Additional Income ─────────────────────────────────────────────
    // Line 1 through 9 are various additional income sources
    // f1_03 = Line 1 (taxable refunds of state/local taxes)
    "topmostSubform[0].Page1[0].f1_03[0]": "0",
    // f1_04 = Line 2a (alimony received)
    "topmostSubform[0].Page1[0].f1_04[0]": "0",
    // f1_05 = Line 3 (business income/loss from Sch C)
    "topmostSubform[0].Page1[0].f1_05[0]": "0",
    // f1_06 = Line 4 (other gains/losses from Form 4797)
    "topmostSubform[0].Page1[0].f1_06[0]": "0",
    // f1_07 = Line 5 (rental real estate, etc. from Sch E)
    "topmostSubform[0].Page1[0].f1_07[0]": "0",
    // f1_11 = Line 7 (capital gain/loss — checkbox c1_3 then amount)
    "topmostSubform[0].Page1[0].Line7_ReadOrder[0].f1_11[0]": "0",
    // f1_36 = Line 9 (net operating loss)
    // f1_37 = Line 10 (total additional income, Part I total)
    "topmostSubform[0].Page1[0].f1_37[0]": "0",
    // f1_38 = Line 10 (carried to Form 1040 line 8)
    "topmostSubform[0].Page1[0].f1_38[0]": "0",

    // ── Part II: Adjustments to Income (Page 2) ───────────────────────────────
    // f2_01 = name, f2_02 = SSN on Page 2
    "topmostSubform[0].Page2[0].f2_01[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page2[0].f2_02[0]": data.ssn,

    // Line 11: Educator expenses
    "topmostSubform[0].Page2[0].f2_04[0]": fmt(educatorExpenses),
    // Line 13: Health savings account deduction (Form 8889)
    // Note: On Schedule 1 Part II, HSA deduction is on line 13
    // f2_06 = Line 13
    "topmostSubform[0].Page2[0].f2_06[0]": fmt(hsaDeduction),
    // Line 17: Self-employed health insurance (not applicable for employees)
    "topmostSubform[0].Page2[0].f2_09[0]": "0",
    // Line 19: Alimony paid
    "topmostSubform[0].Page2[0].f2_11[0]": "0",
    // Line 21: Student loan interest
    // On Schedule 1 Part II, student loan is around line 21
    // f2_13 area — counting from f2_03 (line 11): f2_03=11, f2_04=11, f2_05=12, f2_06=13, f2_07=14, f2_08=15, f2_09=16, f2_10=17, f2_11=18, f2_12=19, f2_13=20, f2_14=21
    "topmostSubform[0].Page2[0].f2_14[0]": fmt(studentLoanInterest),
    // Line 26: Total adjustments (add lines 11–24z)
    // f2_28 or f2_29 area for total
    "topmostSubform[0].Page2[0].f2_28[0]": fmt(totalAdjustments),
    // Line 26 carried to Form 1040, line 10
    "topmostSubform[0].Page2[0].f2_29[0]": fmt(totalAdjustments),
    // Line 30: total
    "topmostSubform[0].Page2[0].f2_30[0]": fmt(totalAdjustments),
  };

  return { formId: "f1040s1", fields };
};
