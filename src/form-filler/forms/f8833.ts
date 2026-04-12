import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm8833: FormMapper = (data, _federalResult, _stateResults, nraResult) => {
  const treaty = data.treaty;
  const treatyExemption = nraResult?.treaty_exemption ?? treaty?.exempt_amount ?? 0;

  // Estimate tax saved (treaty exemption * effective rate)
  const effectiveRate = nraResult?.effective_rate ?? 0;
  const taxSaved = Math.round(treatyExemption * effectiveRate);

  return {
    formId: "f8833",
    fields: {
      // ── Taxpayer identification ────────────────────────────────────────────
      // f1_1 = name (first + last)
      "topmostSubform[0].Page1[0].f1_1[0]": data.first_name + " " + data.last_name,
      // f1_2 = SSN
      "topmostSubform[0].Page1[0].f1_2[0]": data.ssn,
      // f1_3 = address
      "topmostSubform[0].Page1[0].f1_3[0]": data.address.street,
      // f1_4 = city, state, zip
      "topmostSubform[0].Page1[0].f1_4[0]":
        data.address.city + ", " + data.address.state + " " + data.address.zip,
      // f1_5 = country of residence
      "topmostSubform[0].Page1[0].f1_5[0]": data.country_of_tax_residence ?? "",

      // ── Checkbox: type of return (c1_1 = individual, c1_2 = other) ─────────
      "topmostSubform[0].Page1[0].BulletedList1[0].Bullet1[0].c1_1[0]": true,
      "topmostSubform[0].Page1[0].BulletedList1[0].Bullet2[0].c1_2[0]": false,

      // ── Treaty details ─────────────────────────────────────────────────────
      // f1_6 = treaty country, f1_7 = treaty article number
      "topmostSubform[0].Page1[0].Lines1-2_ReadOrder[0].f1_6[0]": treaty?.country ?? "",
      "topmostSubform[0].Page1[0].Lines1-2_ReadOrder[0].f1_7[0]": treaty?.article ?? "",

      // f1_8 = benefit type / provision description
      "topmostSubform[0].Page1[0].f1_8[0]": treaty?.benefit_type ?? "",

      // f1_9 = income code / type
      "topmostSubform[0].Page1[0].f1_9[0]": treaty?.benefit_type ?? "",

      // f1_10 = amount of income exempt under treaty
      "topmostSubform[0].Page1[0].f1_10[0]": fmt(treatyExemption),

      // c1_4 = withholding at reduced rate: c1_4[0]=yes, c1_4[1]=no
      "topmostSubform[0].Page1[0].c1_4[0]": treatyExemption > 0,
      "topmostSubform[0].Page1[0].c1_4[1]": treatyExemption <= 0,

      // f1_11 = tax saved
      "topmostSubform[0].Page1[0].f1_11[0]": fmt(taxSaved),
    },
  };
};
