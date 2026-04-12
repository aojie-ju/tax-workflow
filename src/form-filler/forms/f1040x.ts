import type { FormMapper } from "../types.js";

export const mapForm1040X: FormMapper = (data) => {
  // Form 1040-X: Amended U.S. Individual Income Tax Return
  // This form is a placeholder — user fills in original and corrected amounts.
  // We pre-fill name/SSN/address only; all dollar amounts default to 0.
  //
  // Page 1:
  //   topmostSubform[0].Page1[0].f1_01[0] = first name/MI
  //   f1_02[0] = last name
  //   f1_03[0] = SSN
  //   f1_04[0] = spouse first name/MI (if MFJ)
  //   f1_05[0] = spouse last name (if MFJ)
  //   f1_06[0] = spouse SSN (if MFJ)
  //   f1_07[0] = phone
  //   f1_08[0] = tax year being amended
  //   Address_ReadOrder:
  //     f1_09[0] = street address
  //     f1_10[0] = apt no
  //     f1_11[0] = city
  //     f1_12[0] = state
  //     f1_13[0] = ZIP
  //     f1_14[0] = country (if foreign)
  //     f1_15[0] = foreign postal code
  //     f1_16[0] = foreign province/state
  //   c1_1..c1_3 = checkboxes (filing status change, etc.)
  //   f1_17[0] = tax year checkbox explanation
  //   Income/deductions table lines (f1_18..f1_76): leave at 0 (user completes)

  const fields: Record<string, string | boolean | number> = {
    // Header
    "topmostSubform[0].Page1[0].f1_01[0]": data.first_name,
    "topmostSubform[0].Page1[0].f1_02[0]": data.last_name,
    "topmostSubform[0].Page1[0].f1_03[0]": data.ssn,

    // Spouse (if applicable)
    ...(data.spouse_first_name
      ? { "topmostSubform[0].Page1[0].f1_04[0]": data.spouse_first_name }
      : {}),
    ...(data.spouse_last_name
      ? { "topmostSubform[0].Page1[0].f1_05[0]": data.spouse_last_name }
      : {}),
    ...(data.spouse_ssn
      ? { "topmostSubform[0].Page1[0].f1_06[0]": data.spouse_ssn }
      : {}),

    // Phone
    ...(data.phone
      ? { "topmostSubform[0].Page1[0].f1_07[0]": data.phone }
      : {}),

    // Tax year being amended
    "topmostSubform[0].Page1[0].f1_08[0]": data.tax_year.toString(),

    // Address
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_09[0]": data.address.street,
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_11[0]": data.address.city,
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_12[0]": data.address.state,
    "topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_13[0]": data.address.zip,

    // All dollar amount lines default to 0 (placeholder — user fills details)
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line1[0].f1_18[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line1[0].f1_19[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line1[0].f1_20[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line2[0].f1_21[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line2[0].f1_22[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line2[0].f1_23[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line3[0].f1_24[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line3[0].f1_25[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line3[0].f1_26[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line4a[0].f1_27[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line4a[0].f1_28[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line4a[0].f1_29[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line4b[0].f1_30[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line4b[0].f1_31[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line4b[0].f1_32[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line5[0].f1_33[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line5[0].f1_34[0]": "0",
    "topmostSubform[0].Page1[0].Table_IncomeDeductions[0].Line5[0].f1_35[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line6[0].f1_36[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line6[0].f1_37[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line6[0].f1_38[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line6[0].f1_39[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line7[0].f1_40[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line7[0].f1_41[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line7[0].f1_42[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line8[0].f1_43[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line8[0].f1_44[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line8[0].f1_45[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line9[0].f1_46[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line9[0].f1_47[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line9[0].f1_48[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line10[0].f1_49[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line10[0].f1_50[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line10[0].f1_51[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line11[0].f1_52[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line11[0].f1_53[0]": "0",
    "topmostSubform[0].Page1[0].Table_TaxLiability[0].Line11[0].f1_54[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line12[0].f1_55[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line12[0].f1_56[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line12[0].f1_57[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line13[0].f1_58[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line13[0].f1_59[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line13[0].f1_60[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line14[0].f1_61[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line14[0].f1_62[0]": "0",
    "topmostSubform[0].Page1[0].Table_Payments[0].Line14[0].f1_63[0]": "0",
    "topmostSubform[0].Page1[0].f1_68[0]": "0",
    "topmostSubform[0].Page1[0].f1_69[0]": "0",
    "topmostSubform[0].Page1[0].f1_70[0]": "0",
    "topmostSubform[0].Page1[0].f1_71[0]": "0",
    "topmostSubform[0].Page1[0].f1_72[0]": "0",
    "topmostSubform[0].Page1[0].f1_73[0]": "0",
    "topmostSubform[0].Page1[0].f1_74[0]": "0",
    "topmostSubform[0].Page1[0].f1_75[0]": "0",
    "topmostSubform[0].Page1[0].f1_76[0]": "0",
  };

  return { formId: "f1040x", fields };
};
