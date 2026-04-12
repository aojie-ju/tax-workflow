import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapScheduleA: FormMapper = (data, federalResult) => {
  // Schedule A: Itemized Deductions
  // form1[0].Page1[0].f1_1[0] = name
  // form1[0].Page1[0].f1_2[0] = SSN
  // f1_3 = Line 1 (medical/dental expenses)
  // f1_4 = Line 2 (AGI for threshold calc, inside Line2_ReadOrder)
  // f1_5 = Line 3 (multiply AGI by 7.5%)
  // f1_6 = Line 4 (medical expenses above threshold)
  // f1_7 = Line 5a (state/local income taxes or sales taxes)
  // f1_8 = Line 5b (state/local real estate taxes)
  // f1_9 = Line 5c (personal property taxes)
  // f1_10 = Line 5e (add lines 5a-5d)
  // f1_11 = Line 5f (SALT capped at $10,000)
  // f1_12 = Line 6 (other taxes)
  // f1_13 = Line 7 (SALT total)
  // f1_14 = Line 8a (home mortgage interest from Form 1098)
  // f1_15 = Line 8e (add lines 8a-8d, inside Line8_ReadOrder)
  // f1_16 = inside Line8b_ReadOrder
  // f1_17 = Line 9 (investment interest)
  // f1_18 = Line 10 (total interest)
  // f1_19 = Line 11 (gifts by cash or check)
  // f1_20 = Line 12 (gifts by other means)
  // f1_21 = Line 13 (carryover from prior year)
  // f1_22 = Line 14 (total charitable contributions)
  // f1_23 = Line 15 (casualty/theft losses)
  // f1_24 = Line 16 (other itemized deductions)
  // f1_25 = Line 17 (total — add lines 4+7+10+14+15+16)
  // f1_26..f1_30 = subtotals

  const { deductions } = data;
  const agi = federalResult.agi;

  // Medical expenses: only amount > 7.5% of AGI is deductible
  const medicalTotal = deductions.medical_expenses ?? 0;
  const medicalThreshold = agi * 0.075;
  const medicalDeductible = Math.max(0, medicalTotal - medicalThreshold);

  // SALT: capped at $10,000
  const salt = Math.min(deductions.state_local_taxes ?? 0, 10000);

  // Mortgage interest
  const mortgageInterest = deductions.mortgage_interest ?? 0;

  // Charitable contributions
  const charitableCash = deductions.charitable_cash ?? 0;
  const charitableNoncash = deductions.charitable_noncash ?? 0;
  const charitableTotal = charitableCash + charitableNoncash;

  // Total itemized deductions
  const totalItemized = Math.round(
    medicalDeductible + salt + mortgageInterest + charitableTotal,
  );

  const fields: Record<string, string | boolean | number> = {
    // Header
    "form1[0].Page1[0].f1_1[0]": `${data.first_name} ${data.last_name}`,
    "form1[0].Page1[0].f1_2[0]": data.ssn,

    // Medical expenses (Part I)
    "form1[0].Page1[0].f1_3[0]": fmt(medicalTotal),
    "form1[0].Page1[0].Line2_ReadOrder[0].f1_4[0]": fmt(Math.round(agi)),
    "form1[0].Page1[0].f1_5[0]": fmt(Math.round(medicalThreshold)),
    "form1[0].Page1[0].f1_6[0]": fmt(Math.round(medicalDeductible)),

    // Taxes paid (Part II)
    // Line 5a: state/local income taxes
    "form1[0].Page1[0].f1_7[0]": fmt(deductions.state_local_taxes ?? 0),
    // Line 5b: real estate taxes (0 — not tracked separately)
    "form1[0].Page1[0].f1_8[0]": "0",
    // Line 5c: personal property taxes
    "form1[0].Page1[0].f1_9[0]": "0",
    // Line 5e: total of 5a-5d
    "form1[0].Page1[0].f1_10[0]": fmt(deductions.state_local_taxes ?? 0),
    // Line 5f: SALT capped at $10,000
    "form1[0].Page1[0].f1_11[0]": fmt(salt),
    // Line 6: other taxes
    "form1[0].Page1[0].f1_12[0]": "0",
    // Line 7: total taxes (= line 5f + line 6)
    "form1[0].Page1[0].f1_13[0]": fmt(salt),

    // Interest paid (Part III)
    // Line 8a: home mortgage interest from Form 1098
    "form1[0].Page1[0].f1_14[0]": fmt(mortgageInterest),
    // Line 8e: total mortgage interest (inside Line8_ReadOrder)
    "form1[0].Page1[0].Line8_ReadOrder[0].c1_2[0]": false,
    "form1[0].Page1[0].Line8b_ReadOrder[0].f1_16[0]": fmt(mortgageInterest),
    // Line 9: investment interest
    "form1[0].Page1[0].f1_17[0]": "0",
    // Line 10: total interest
    "form1[0].Page1[0].f1_18[0]": fmt(mortgageInterest),

    // Gifts to charity (Part IV)
    // Line 11: cash contributions
    "form1[0].Page1[0].f1_19[0]": fmt(charitableCash),
    // Line 12: other than cash
    "form1[0].Page1[0].f1_20[0]": fmt(charitableNoncash),
    // Line 13: carryover
    "form1[0].Page1[0].f1_21[0]": "0",
    // Line 14: total charitable contributions
    "form1[0].Page1[0].f1_22[0]": fmt(charitableTotal),

    // Casualty/theft losses
    "form1[0].Page1[0].f1_23[0]": "0",

    // Other itemized deductions
    "form1[0].Page1[0].f1_24[0]": fmt(deductions.other_itemized ?? 0),

    // Line 17: Total itemized deductions
    "form1[0].Page1[0].f1_25[0]": fmt(totalItemized),
  };

  return { formId: "f1040sa", fields };
};
