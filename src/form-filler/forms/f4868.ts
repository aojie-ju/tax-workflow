import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm4868: FormMapper = (data, federalResult) => {
  // Form 4868: Application for Automatic Extension of Time to File
  // topmostSubform[0].Page1[0].VoucherHeader[0].f1_1[0] = first name/MI
  // VoucherHeader[0].f1_2[0] = last name
  // VoucherHeader[0].f1_3[0] = SSN
  // PartI_ReadOrder:
  //   f1_4[0] = street address
  //   f1_5[0] = apt no
  //   f1_6[0] = city
  //   f1_7[0] = state
  //   f1_8[0] = ZIP
  //   f1_9[0] = country (if foreign)
  //   f1_10[0] = foreign postal code
  // f1_11[0] = spouse SSN (if MFJ)
  // f1_12[0] = Line 4: estimated total tax liability
  // f1_13[0] = Line 5: total payments (withholding + estimated)
  // f1_14[0] = Line 6: balance due (line 4 minus line 5)
  // c1_1[0] = checkbox: out of country
  // c1_2[0] = checkbox: Form 1040-NR filer
  // f3_1[0] on Page3 = additional info

  const estimatedTax = Math.max(0, federalResult.total_tax);
  const totalWithheld = federalResult.total_withheld;
  const balanceDue = Math.max(0, estimatedTax - totalWithheld);

  const fields: Record<string, string | boolean | number> = {
    // Header
    "topmostSubform[0].Page1[0].VoucherHeader[0].f1_1[0]": data.first_name,
    "topmostSubform[0].Page1[0].VoucherHeader[0].f1_2[0]": data.last_name,
    "topmostSubform[0].Page1[0].VoucherHeader[0].f1_3[0]": data.ssn,

    // Address
    "topmostSubform[0].Page1[0].PartI_ReadOrder[0].f1_4[0]": data.address.street,
    "topmostSubform[0].Page1[0].PartI_ReadOrder[0].f1_6[0]": data.address.city,
    "topmostSubform[0].Page1[0].PartI_ReadOrder[0].f1_7[0]": data.address.state,
    "topmostSubform[0].Page1[0].PartI_ReadOrder[0].f1_8[0]": data.address.zip,

    // Spouse SSN (if MFJ)
    ...(data.spouse_ssn
      ? { "topmostSubform[0].Page1[0].f1_11[0]": data.spouse_ssn }
      : {}),

    // Line 4: Estimated total tax liability
    "topmostSubform[0].Page1[0].f1_12[0]": fmt(Math.round(estimatedTax)),

    // Line 5: Total payments (withholding)
    "topmostSubform[0].Page1[0].f1_13[0]": fmt(Math.round(totalWithheld)),

    // Line 6: Balance due with extension
    "topmostSubform[0].Page1[0].f1_14[0]": fmt(balanceDue),

    // Checkboxes
    "topmostSubform[0].Page1[0].c1_1[0]": false,
    "topmostSubform[0].Page1[0].c1_2[0]": false,
  };

  return { formId: "f4868", fields };
};
