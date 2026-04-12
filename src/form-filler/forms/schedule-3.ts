import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapSchedule3: FormMapper = (data, federalResult) => {
  // Schedule 3: Additional Credits and Payments
  // topmostSubform[0].Page1[0].f1_01[0] = name
  // topmostSubform[0].Page1[0].f1_02[0] = SSN
  // f1_03 = Line 1 (Foreign tax credit)
  // f1_04 = Line 2 (Child/dependent care)
  // f1_05 = Line 3 (Education credits from Form 8863)
  // f1_06 = Line 4 (Retirement savers credit)
  // f1_07 = Line 5 (Energy credits)
  // f1_08 = Line 6d (total nonrefundable credits subtotal)
  // f1_37 = Line 15 (total additional credits and payments)

  const educationCredit = data.credits.education.reduce((sum, edu) => {
    // AOTC: up to $2,500 per student; LLC: up to $2,000 per return
    if (edu.credit_type === "american_opportunity") {
      const eligible = Math.min(edu.tuition_paid, 4000);
      return sum + Math.min(eligible * 0.625 + Math.min(eligible, 2000) * 0.375, 2500);
    }
    if (edu.credit_type === "lifetime_learning") {
      return sum + Math.min(edu.tuition_paid * 0.2, 2000);
    }
    return sum;
  }, 0);

  const retirementSaversAmt = data.credits.retirement_savers
    ? Math.min(federalResult.agi * 0.1, 1000)
    : 0;

  const energyCreditsAmt = data.credits.energy_credits.reduce(
    (sum, e) => sum + e.amount,
    0,
  );

  const totalNonrefundable = Math.round(
    educationCredit + retirementSaversAmt + energyCreditsAmt,
  );

  const fields: Record<string, string | boolean | number> = {
    // Header
    "topmostSubform[0].Page1[0].f1_01[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_02[0]": data.ssn,

    // Line 1: Foreign tax credit
    "topmostSubform[0].Page1[0].f1_03[0]": "0",

    // Line 2: Child/dependent care expenses credit
    "topmostSubform[0].Page1[0].f1_04[0]": "0",

    // Line 3: Education credits from Form 8863
    "topmostSubform[0].Page1[0].f1_05[0]": fmt(Math.round(educationCredit)),

    // Line 4: Retirement savings contributions credit
    "topmostSubform[0].Page1[0].f1_06[0]": fmt(Math.round(retirementSaversAmt)),

    // Line 5: Energy credits
    "topmostSubform[0].Page1[0].f1_07[0]": fmt(Math.round(energyCreditsAmt)),

    // Line 6d: Total nonrefundable credits (add lines 1-6c)
    "topmostSubform[0].Page1[0].f1_08[0]": fmt(totalNonrefundable),

    // Line 8: Total (add line 6d and line 7)
    "topmostSubform[0].Page1[0].f1_09[0]": fmt(totalNonrefundable),

    // Lines 9-14: Other payments/refundable credits (leave at 0)
    "topmostSubform[0].Page1[0].f1_10[0]": "0",
    "topmostSubform[0].Page1[0].f1_11[0]": "0",
    "topmostSubform[0].Page1[0].f1_12[0]": "0",
    "topmostSubform[0].Page1[0].f1_13[0]": "0",
    "topmostSubform[0].Page1[0].f1_14[0]": "0",
    "topmostSubform[0].Page1[0].f1_15[0]": "0",

    // Line 15: Total additional credits and payments
    "topmostSubform[0].Page1[0].f1_37[0]": fmt(totalNonrefundable),
  };

  return { formId: "f1040s3", fields };
};
