import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapScheduleB: FormMapper = (data) => {
  // Schedule B: Interest and Ordinary Dividends
  // topmostSubform[0].Page1[0].f1_01[0] = name
  // topmostSubform[0].Page1[0].f1_02[0] = SSN
  // Part I Interest (lines 1-4):
  //   f1_03 = payer 1 name (inside Line1_ReadOrder)
  //   f1_04 = amount 1
  //   f1_05/f1_06 = payer 2 name/amount
  //   ... up to about 14 payers (f1_03..f1_32 interleaved name/amount)
  //   f1_33 = Line 2 (total interest, inside ReadOrderControl)
  //   f1_34 = Line 3 (US savings bonds/treasury)
  //   f1_35 = Line 4 (total ordinary interest)
  // Part II Dividends (lines 5-6):
  //   f1_36..f1_63 = payer names/amounts
  //   f1_64 = Line 6 (total ordinary dividends)
  // Part III (foreign accounts):
  //   f1_65, f1_66 = yes/no checkboxes answers

  const { income } = data;
  const intPayers = income["1099_int"];
  const divPayers = income["1099_div"];

  const fields: Record<string, string | boolean | number> = {
    // Header
    "topmostSubform[0].Page1[0].f1_01[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_02[0]": data.ssn,
  };

  // Part I: Interest payers (up to 14 payers)
  // Fields: f1_03/f1_04, f1_05/f1_06, f1_07/f1_08, f1_09/f1_10, ...
  // First payer is inside Line1_ReadOrder
  const intFieldPairs: Array<[string, string]> = [
    [
      "topmostSubform[0].Page1[0].Line1_ReadOrder[0].f1_03[0]",
      "topmostSubform[0].Page1[0].f1_04[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_05[0]",
      "topmostSubform[0].Page1[0].f1_06[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_07[0]",
      "topmostSubform[0].Page1[0].f1_08[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_09[0]",
      "topmostSubform[0].Page1[0].f1_10[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_11[0]",
      "topmostSubform[0].Page1[0].f1_12[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_13[0]",
      "topmostSubform[0].Page1[0].f1_14[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_15[0]",
      "topmostSubform[0].Page1[0].f1_16[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_17[0]",
      "topmostSubform[0].Page1[0].f1_18[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_19[0]",
      "topmostSubform[0].Page1[0].f1_20[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_21[0]",
      "topmostSubform[0].Page1[0].f1_22[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_23[0]",
      "topmostSubform[0].Page1[0].f1_24[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_25[0]",
      "topmostSubform[0].Page1[0].f1_26[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_27[0]",
      "topmostSubform[0].Page1[0].f1_28[0]",
    ],
    [
      "topmostSubform[0].Page1[0].f1_29[0]",
      "topmostSubform[0].Page1[0].f1_30[0]",
    ],
  ];

  let totalInt = 0;
  intPayers.slice(0, intFieldPairs.length).forEach((payer, i) => {
    fields[intFieldPairs[i][0]] = payer.payer;
    fields[intFieldPairs[i][1]] = fmt(payer.amount);
    totalInt += payer.amount;
  });

  // Line 1 subtotal (inside ReadOrderControl) = f1_34
  fields["topmostSubform[0].Page1[0].ReadOrderControl[0].f1_34[0]"] = fmt(Math.round(totalInt));
  // Line 4: total ordinary interest = f1_35
  fields["topmostSubform[0].Page1[0].f1_35[0]"] = fmt(Math.round(totalInt));

  // Part II: Dividend payers (up to 14 payers)
  // Fields starting at f1_36, pairs at f1_36/f1_37, f1_38/f1_39, ...
  const divStartNum = 36;
  let totalDiv = 0;
  divPayers.slice(0, 14).forEach((payer, i) => {
    const nameField = `topmostSubform[0].Page1[0].f1_${divStartNum + i * 2}[0]`;
    const amtField = `topmostSubform[0].Page1[0].f1_${divStartNum + i * 2 + 1}[0]`;
    fields[nameField] = payer.payer;
    fields[amtField] = fmt(payer.ordinary);
    totalDiv += payer.ordinary;
  });

  // Line 6: total ordinary dividends = f1_64
  fields["topmostSubform[0].Page1[0].f1_64[0]"] = fmt(Math.round(totalDiv));

  // Part III: Foreign accounts — checkbox answers (No = second option)
  // f1_65/f1_66 = "No" checkboxes
  fields["topmostSubform[0].Page1[0].f1_65[0]"] = "No";
  fields["topmostSubform[0].Page1[0].f1_66[0]"] = "No";

  return { formId: "f1040sb", fields };
};
