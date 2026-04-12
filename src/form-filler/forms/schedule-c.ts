import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapScheduleC: FormMapper = (data) => {
  // Schedule C: Profit or Loss from Business
  // topmostSubform[0].Page1[0].f1_1[0] = taxpayer name
  // topmostSubform[0].Page1[0].f1_2[0] = SSN
  // f1_3[0] = principal business or profession
  // f1_5[0] = business name
  // f1_7[0] = business address
  // f1_8[0] = city/state/zip
  // f1_10[0] = Line 1: Gross receipts/sales
  // f1_11[0] = Line 2: Returns and allowances
  // f1_12[0] = Line 3: Subtract line 2 from line 1
  // f1_13[0] = Line 4: Cost of goods sold (from Part III)
  // f1_14[0] = Line 5: Gross profit
  // f1_15[0] = Line 6: Other income
  // f1_16[0] = Line 7: Gross income (add lines 5 and 6)
  // Lines 8-27 (expenses): f1_17..f1_40
  // f1_28 = Line 12: depletion
  // f1_41[0] = Line 28: Total expenses
  // f1_42[0] = Line 29: Tentative profit (line 7 minus line 28)
  // f1_43[0] = Line 30a: home office (inside Line30_ReadOrder)
  // f1_44[0] = Line 30b: home office (inside Line30_ReadOrder)
  // f1_45[0] = Line 31: Net profit or (loss)
  // f1_46[0] = Line 32: Net profit or (loss) carried to Schedule 1

  const { income, deductions } = data;

  // Use all 1099-NEC income as self-employment gross receipts
  const grossReceipts = income["1099_nec"].reduce(
    (sum, f) => sum + f.nonemployee_compensation,
    0,
  );

  const homeOffice = deductions.home_office ?? 0;
  const vehicleMiles = deductions.vehicle_business_miles ?? 0;
  // Standard mileage rate 2025: $0.70/mile
  const vehicleExpense = vehicleMiles * 0.7;

  // Total business expenses (simple model)
  const totalExpenses = Math.round(homeOffice + vehicleExpense);
  const netProfit = Math.round(grossReceipts - totalExpenses);

  const primaryPayer = income["1099_nec"][0];
  const businessName = primaryPayer?.payer ?? "";

  const fields: Record<string, string | boolean | number> = {
    // Header
    "topmostSubform[0].Page1[0].f1_1[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_2[0]": data.ssn,

    // Business info
    "topmostSubform[0].Page1[0].f1_3[0]": data.occupation ?? "Self-Employment",
    "topmostSubform[0].Page1[0].f1_5[0]": businessName,
    "topmostSubform[0].Page1[0].f1_7[0]": data.address.street,
    "topmostSubform[0].Page1[0].f1_8[0]": `${data.address.city}, ${data.address.state} ${data.address.zip}`,

    // Part I: Income
    // Line 1: Gross receipts/sales
    "topmostSubform[0].Page1[0].f1_10[0]": fmt(Math.round(grossReceipts)),
    // Line 2: Returns/allowances
    "topmostSubform[0].Page1[0].f1_11[0]": "0",
    // Line 3: Subtract line 2 from line 1
    "topmostSubform[0].Page1[0].f1_12[0]": fmt(Math.round(grossReceipts)),
    // Line 4: Cost of goods sold
    "topmostSubform[0].Page1[0].f1_13[0]": "0",
    // Line 5: Gross profit
    "topmostSubform[0].Page1[0].f1_14[0]": fmt(Math.round(grossReceipts)),
    // Line 6: Other income
    "topmostSubform[0].Page1[0].f1_15[0]": "0",
    // Line 7: Gross income
    "topmostSubform[0].Page1[0].f1_16[0]": fmt(Math.round(grossReceipts)),

    // Part II: Expenses
    // Line 9: Car/truck expenses
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_18[0]": fmt(Math.round(vehicleExpense)),
    // All other expense lines: 0
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_17[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_19[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_20[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_21[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_22[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_23[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_24[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_25[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_26[0]": "0",
    "topmostSubform[0].Page1[0].Lines8-17[0].f1_27[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_28[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_29[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_30[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_31[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_32[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_33[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_34[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_35[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_36[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_37[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_38[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_39[0]": "0",
    "topmostSubform[0].Page1[0].Lines18-27[0].f1_40[0]": "0",

    // Line 28: Total expenses
    "topmostSubform[0].Page1[0].f1_41[0]": fmt(totalExpenses),
    // Line 29: Tentative profit
    "topmostSubform[0].Page1[0].f1_42[0]": fmt(netProfit > 0 ? netProfit + Math.round(homeOffice) : 0),

    // Line 30: Business use of home
    "topmostSubform[0].Page1[0].Line30_ReadOrder[0].f1_43[0]": fmt(Math.round(homeOffice)),
    "topmostSubform[0].Page1[0].Line30_ReadOrder[0].f1_44[0]": fmt(Math.round(homeOffice)),

    // Line 31: Net profit
    "topmostSubform[0].Page1[0].f1_45[0]": fmt(netProfit),
    // Line 32
    "topmostSubform[0].Page1[0].f1_46[0]": fmt(netProfit),
  };

  return { formId: "f1040sc", fields };
};
