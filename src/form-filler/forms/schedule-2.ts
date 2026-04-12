import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapSchedule2: FormMapper = (data, federalResult) => {
  // Schedule 2: Additional Taxes
  // Page 1: AMT and other taxes
  // f1_01 = name, f1_02 = SSN
  // f1_03..f1_06 = Lines 1-4 (AMT, excess advance PTC, etc.)
  // f1_27 = total additional taxes (Part II total)
  // Page 2: f2_01..f2_24 = Part II additional taxes

  const fields: Record<string, string | boolean | number> = {
    // Header
    "form1[0].Page1[0].f1_01[0]": `${data.first_name} ${data.last_name}`,
    "form1[0].Page1[0].f1_02[0]": data.ssn,

    // Line 1: Alternative minimum tax (simplified: 0 for most taxpayers)
    "form1[0].Page1[0].Line1a_ReadOrder[0].f1_03[0]": "0",

    // Line 2: Excess advance PTC repayment
    "form1[0].Page1[0].f1_04[0]": "0",

    // Line 3: Total (add lines 1 and 2)
    "form1[0].Page1[0].f1_05[0]": "0",

    // Line 4: Self-employment tax (from Schedule SE)
    // SE tax = net SE income * 0.9235 * 0.153
    ...((): Record<string, string> => {
      const necTotal = data.income["1099_nec"].reduce(
        (sum, f) => sum + f.nonemployee_compensation,
        0,
      );
      const netSE = necTotal * 0.9235;
      const seTax = netSE > 400 ? Math.round(netSE * 0.153) : 0;
      return {
        "form1[0].Page1[0].f1_06[0]": fmt(seTax),
        // Line 10: Total (Part II total) — only SE tax for now
        "form1[0].Page1[0].f1_27[0]": fmt(seTax),
      };
    })(),

    // Page 2 header
    "form1[0].Page2[0].Line17a_ReadOrder[0].Line17_ReadOrder[0].f2_01[0]": `${data.first_name} ${data.last_name}`,
    "form1[0].Page2[0].Line17a_ReadOrder[0].f2_02[0]": data.ssn,

    // Lines 17-21 (other taxes): leave at 0
    "form1[0].Page2[0].f2_03[0]": "0",
    "form1[0].Page2[0].f2_04[0]": "0",
    "form1[0].Page2[0].f2_05[0]": "0",

    // Line 23: Total additional taxes from Page 2
    "form1[0].Page2[0].f2_24[0]": "0",
  };

  return { formId: "f1040s2", fields };
};
