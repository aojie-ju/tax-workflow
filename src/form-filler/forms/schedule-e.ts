import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapScheduleE: FormMapper = (data) => {
  // Schedule E: Supplemental Income and Loss
  // topmostSubform[0].Page1[0].f1_1[0] = name
  // topmostSubform[0].Page1[0].f1_2[0] = SSN
  // Table_Line1a: property A address = f1_3[0], B = f1_4[0], C = f1_5[0]
  // Table_Line1b: property type (QJV?) = f1_6[0], f1_7[0], f1_8[0]
  // Table_Line2: for/personal use days = f1_9/f1_10(A), f1_11/f1_12(B), f1_13/f1_14(C)
  // f1_15[0] = Line 2 continuation
  // Table_Income Line3: rents received = f1_16(A), f1_17(B), f1_18(C)
  // Table_Income Line4: royalties = f1_19(A), f1_20(B), f1_21(C)
  // Table_Expenses:
  //   Line5: advertising = f1_22-f1_24
  //   Line6: auto/travel = f1_25-f1_27
  //   Line7: cleaning = f1_28-f1_30
  //   Line8: commissions = f1_31-f1_33
  //   Line9: insurance = f1_34-f1_36
  //   Line10: legal = f1_37-f1_39
  //   Line11: management fees = f1_40-f1_42
  //   Line12: mortgage interest = f1_43-f1_45
  //   Line13: other interest = f1_46-f1_48
  //   Line14: repairs = f1_49-f1_51
  //   Line15: supplies = f1_52-f1_54
  //   Line16: taxes = f1_55-f1_57
  //   Line17: utilities = f1_58-f1_60
  //   Line18: depreciation = f1_61-f1_63
  //   Line19: other expenses = f1_64-f1_67
  //   Line20: total expenses = f1_68-f1_70
  //   Line21: net income/loss = f1_71-f1_73
  //   Line22: deductible expenses = f1_74-f1_76
  // f1_77..f1_84 = summary lines

  const rentals = data.income.schedule_e_rental;

  const fields: Record<string, string | boolean | number> = {
    "topmostSubform[0].Page1[0].f1_1[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_2[0]": data.ssn,
  };

  // Support up to 3 properties (columns A, B, C)
  const propAddressFields = [
    "topmostSubform[0].Page1[0].Table_Line1a[0].RowA[0].f1_3[0]",
    "topmostSubform[0].Page1[0].Table_Line1a[0].RowB[0].f1_4[0]",
    "topmostSubform[0].Page1[0].Table_Line1a[0].RowC[0].f1_5[0]",
  ];
  const rentsReceivedFields = [
    "topmostSubform[0].Page1[0].Table_Income[0].Line3[0].f1_16[0]",
    "topmostSubform[0].Page1[0].Table_Income[0].Line3[0].f1_17[0]",
    "topmostSubform[0].Page1[0].Table_Income[0].Line3[0].f1_18[0]",
  ];
  const advertisingFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line5[0].f1_22[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line5[0].f1_23[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line5[0].f1_24[0]",
  ];
  const insuranceFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line9[0].f1_34[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line9[0].f1_35[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line9[0].f1_36[0]",
  ];
  const mortgageIntFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line12[0].f1_43[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line12[0].f1_44[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line12[0].f1_45[0]",
  ];
  const repairsFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line14[0].f1_49[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line14[0].f1_50[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line14[0].f1_51[0]",
  ];
  const taxesFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line16[0].f1_55[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line16[0].f1_56[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line16[0].f1_57[0]",
  ];
  const utilitiesFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line17[0].f1_58[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line17[0].f1_59[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line17[0].f1_60[0]",
  ];
  const depreciationFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line18[0].f1_61[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line18[0].f1_62[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line18[0].f1_63[0]",
  ];
  const totalExpensesFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line20[0].f1_68[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line20[0].f1_69[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line20[0].f1_70[0]",
  ];
  const netIncomeFields = [
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line21[0].f1_71[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line21[0].f1_72[0]",
    "topmostSubform[0].Page1[0].Table_Expenses[0].Line21[0].f1_73[0]",
  ];

  let totalNetIncome = 0;

  rentals.slice(0, 3).forEach((prop, i) => {
    const totalExpenses = Math.round(
      (prop.advertising ?? 0) +
        (prop.auto_travel ?? 0) +
        (prop.cleaning_maintenance ?? 0) +
        (prop.commissions ?? 0) +
        (prop.insurance ?? 0) +
        (prop.legal_professional ?? 0) +
        (prop.management_fees ?? 0) +
        (prop.mortgage_interest ?? 0) +
        (prop.other_interest ?? 0) +
        (prop.repairs ?? 0) +
        (prop.supplies ?? 0) +
        (prop.taxes ?? 0) +
        (prop.utilities ?? 0) +
        (prop.depreciation ?? 0) +
        (prop.other_expenses ?? 0),
    );
    const netIncome = Math.round(prop.rents_received - totalExpenses);
    totalNetIncome += netIncome;

    fields[propAddressFields[i]] = prop.property_address;
    fields[rentsReceivedFields[i]] = fmt(Math.round(prop.rents_received));
    fields[advertisingFields[i]] = fmt(Math.round(prop.advertising ?? 0));
    fields[insuranceFields[i]] = fmt(Math.round(prop.insurance ?? 0));
    fields[mortgageIntFields[i]] = fmt(Math.round(prop.mortgage_interest ?? 0));
    fields[repairsFields[i]] = fmt(Math.round(prop.repairs ?? 0));
    fields[taxesFields[i]] = fmt(Math.round(prop.taxes ?? 0));
    fields[utilitiesFields[i]] = fmt(Math.round(prop.utilities ?? 0));
    fields[depreciationFields[i]] = fmt(Math.round(prop.depreciation ?? 0));
    fields[totalExpensesFields[i]] = fmt(totalExpenses);
    fields[netIncomeFields[i]] = fmt(netIncome);
  });

  // Summary: f1_77..f1_84
  fields["topmostSubform[0].Page1[0].f1_77[0]"] = fmt(Math.round(
    rentals.slice(0, 3).reduce((s, p) => s + p.rents_received, 0),
  ));
  fields["topmostSubform[0].Page1[0].f1_84[0]"] = fmt(totalNetIncome);

  return { formId: "f1040se", fields };
};
