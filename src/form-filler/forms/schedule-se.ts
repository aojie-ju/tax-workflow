import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapScheduleSE: FormMapper = (data) => {
  // Schedule SE: Self-Employment Tax
  // topmostSubform[0].Page1[0].f1_1[0] = name
  // topmostSubform[0].Page1[0].f1_2[0] = SSN
  // Section A (short schedule SE):
  //   f1_3[0] = Line 1a: Net farm profit/loss
  //   f1_4[0] = Line 1b: Social security benefits
  //   f1_5[0] = Line 2: Net profit/loss from Sch C (or F)
  //   f1_6[0] = Line 3: Combine lines 1a, 1b, and 2
  //   f1_7[0] = Line 4a: Multiply line 3 by 0.9235
  //   f1_8[0] = Line 4b: ...
  //   f1_9[0] = Line 4c: Self-employment income
  //   Line5a_ReadOrder: f1_10[0] = Social security wage base
  //   f1_11[0] = Line 5b: Tentative social security tax
  //   f1_12[0] = Line 6: SE tax
  //   f1_13[0] = Line 7: Deduction for half of SE tax
  // Section B (Page2): f2_1..f2_4

  const necTotal = data.income["1099_nec"].reduce(
    (sum, f) => sum + f.nonemployee_compensation,
    0,
  );

  // Net profit from Schedule C (gross minus expenses)
  // For simplicity use gross receipts
  const netProfit = necTotal;

  // Line 3: combined SE income
  const combinedSE = netProfit;

  // Line 4a: multiply by 0.9235
  const sEIncome = combinedSE * 0.9235;

  // Social security wage base 2025: $176,100
  const ssWageBase = 176100;
  const ssTaxableAmount = Math.min(sEIncome, ssWageBase);

  // Line 5b: Social security tax (12.4%)
  const ssTax = ssTaxableAmount * 0.124;
  // Medicare tax (2.9%)
  const medicareTax = sEIncome * 0.029;
  // Additional Medicare (0.9% over $200k single/$250k MFJ) — simplified: 0
  const seTax = ssTax + medicareTax;

  // Line 7: deduction = half of SE tax
  const halfSETax = seTax / 2;

  const fields: Record<string, string | boolean | number> = {
    // Header
    "topmostSubform[0].Page1[0].f1_1[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_2[0]": data.ssn,

    // Section A
    // Line 1a: Net farm profit
    "topmostSubform[0].Page1[0].f1_3[0]": "0",
    // Line 1b: Social security benefits (not applicable for SE)
    "topmostSubform[0].Page1[0].f1_4[0]": "0",
    // Line 2: Net profit from Sch C
    "topmostSubform[0].Page1[0].f1_5[0]": fmt(Math.round(netProfit)),
    // Line 3: Combined
    "topmostSubform[0].Page1[0].f1_6[0]": fmt(Math.round(combinedSE)),
    // Line 4a: × 0.9235
    "topmostSubform[0].Page1[0].f1_7[0]": fmt(Math.round(sEIncome)),
    // Line 4b/4c: self-employment income
    "topmostSubform[0].Page1[0].f1_8[0]": fmt(Math.round(sEIncome)),
    "topmostSubform[0].Page1[0].f1_9[0]": fmt(Math.round(sEIncome)),
    // Line 5a: wage base
    "topmostSubform[0].Page1[0].Line5a_ReadOrder[0].f1_10[0]": fmt(ssWageBase),
    // Line 5b: SS tax
    "topmostSubform[0].Page1[0].f1_11[0]": fmt(Math.round(ssTax)),
    // Line 6: SE tax (SS + Medicare)
    "topmostSubform[0].Page1[0].f1_12[0]": fmt(Math.round(seTax)),
    // Line 7: Deduction (half SE tax)
    "topmostSubform[0].Page1[0].f1_13[0]": fmt(Math.round(halfSETax)),
    // Additional lines
    "topmostSubform[0].Page1[0].f1_14[0]": "0",
    "topmostSubform[0].Page1[0].f1_15[0]": "0",
    "topmostSubform[0].Page1[0].f1_16[0]": "0",
    "topmostSubform[0].Page1[0].f1_17[0]": "0",
    "topmostSubform[0].Page1[0].f1_18[0]": "0",
    "topmostSubform[0].Page1[0].f1_19[0]": "0",
    "topmostSubform[0].Page1[0].f1_20[0]": "0",
    "topmostSubform[0].Page1[0].f1_21[0]": "0",
    "topmostSubform[0].Page1[0].f1_22[0]": "0",

    // Page 2: Optional methods
    "topmostSubform[0].Page2[0].f2_1[0]": "0",
    "topmostSubform[0].Page2[0].f2_2[0]": "0",
    "topmostSubform[0].Page2[0].f2_3[0]": "0",
    "topmostSubform[0].Page2[0].f2_4[0]": "0",
  };

  return { formId: "f1040sse", fields };
};
