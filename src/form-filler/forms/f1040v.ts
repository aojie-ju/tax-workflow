import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm1040V: FormMapper = (data, federalResult) => {
  // Form 1040-V: Payment Voucher
  // topmostSubform[0].Page1[0].f1_1[0] = SSN
  // f1_2[0] = spouse SSN (if MFJ)
  // f1_3[0] = dollars owed
  // f1_5[0] = first name, middle initial
  // f1_6[0] = last name
  // f1_7[0] = spouse first name/middle initial (if MFJ)
  // f1_8[0] = spouse last name (if MFJ)
  // f1_9[0] = address (street/apt)
  // f1_10[0] = city
  // f1_11[0] = state
  // f1_12[0] = ZIP
  // f1_13[0] = country (if foreign)
  // f1_14[0] = daytime phone
  // f1_15[0] = additional address info
  // f1_16[0] = additional info

  const refundOrOwed = federalResult.refund_or_owed;
  const amountOwed = refundOrOwed < 0 ? Math.abs(refundOrOwed) : 0;

  const fields: Record<string, string | boolean | number> = {
    // SSN
    "topmostSubform[0].Page1[0].f1_1[0]": data.ssn,

    // Spouse SSN (if MFJ)
    ...(data.spouse_ssn
      ? { "topmostSubform[0].Page1[0].f1_2[0]": data.spouse_ssn }
      : {}),

    // Amount owed (dollars and cents: enter as whole dollars)
    "topmostSubform[0].Page1[0].f1_3[0]": fmt(amountOwed),

    // Taxpayer name
    "topmostSubform[0].Page1[0].f1_5[0]": data.first_name,
    "topmostSubform[0].Page1[0].f1_6[0]": data.last_name,

    // Spouse name (if MFJ)
    ...(data.spouse_first_name
      ? { "topmostSubform[0].Page1[0].f1_7[0]": data.spouse_first_name }
      : {}),
    ...(data.spouse_last_name
      ? { "topmostSubform[0].Page1[0].f1_8[0]": data.spouse_last_name }
      : {}),

    // Address
    "topmostSubform[0].Page1[0].f1_9[0]": data.address.street,
    "topmostSubform[0].Page1[0].f1_10[0]": data.address.city,
    "topmostSubform[0].Page1[0].f1_11[0]": data.address.state,
    "topmostSubform[0].Page1[0].f1_12[0]": data.address.zip,

    // Phone
    ...(data.phone
      ? { "topmostSubform[0].Page1[0].f1_14[0]": data.phone }
      : {}),
  };

  return { formId: "f1040v", fields };
};
