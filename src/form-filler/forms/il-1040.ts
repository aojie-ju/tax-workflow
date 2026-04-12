import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

// Illinois flat income tax rate and personal exemption
const IL_TAX_RATE = 0.0495;
const IL_PERSONAL_EXEMPTION = 2625;

export const mapIL1040: FormMapper = (data, federalResult, stateResults) => {
  const ilResult = stateResults.find((s) => s.state === "IL");

  const federalAGI = federalResult.agi;
  const ilTaxableIncome = ilResult?.state_taxable_income ?? Math.max(0, federalAGI - IL_PERSONAL_EXEMPTION);
  const ilTax = ilResult?.state_tax ?? Math.round(ilTaxableIncome * IL_TAX_RATE);
  const stateWithheld = ilResult?.state_withheld ?? 0;
  const refundOrOwed = ilResult?.state_refund_or_owed ?? stateWithheld - ilTax;
  const refundAmt = refundOrOwed > 0 ? refundOrOwed : 0;
  const owedAmt = refundOrOwed < 0 ? Math.abs(refundOrOwed) : 0;

  // Parse first name + middle initial from first_name field
  const nameParts = data.first_name.split(" ");
  const firstName = nameParts[0] ?? data.first_name;
  const middleInitial = nameParts[1] ? nameParts[1][0] : "";
  const firstNameMI = middleInitial ? firstName + " " + middleInitial : firstName;

  return {
    formId: "il-1040",
    fields: {
      // ── Step 1: Personal information ──────────────────────────────────────
      "step1-A-firstnamemi": firstNameMI,
      "step1-A-lastname": data.last_name,
      "step1-A-ssn": data.ssn,
      "step1-A-mailingaddress": data.address.street,
      "step1-A-city": data.address.city,
      "step1-A-state": data.address.state,
      "step1-A-zip": data.address.zip,

      // ── Step 2: Income ─────────────────────────────────────────────────────
      // Federal AGI (from federal return)
      "Federally adjusted income": fmt(federalAGI),

      // ── Step 3: Base income and exemptions ────────────────────────────────
      "Total income": fmt(federalAGI),
      "Illinois base income": fmt(federalAGI),
      // Personal exemption ($2,625)
      "Exemption amount": fmt(IL_PERSONAL_EXEMPTION),
      "Exemption allowance": fmt(IL_PERSONAL_EXEMPTION),

      // ── Step 4: Tax ────────────────────────────────────────────────────────
      // Taxable income (base income minus exemption)
      "Illinois net income from Schedule NR": fmt(ilTaxableIncome),
      // IL income tax at flat 4.95%
      "Income tax": fmt(ilTax),
      "Total Tax": fmt(ilTax),
      "Total tax from Page 1": fmt(ilTax),

      // ── Step 5: Withholding and payments ──────────────────────────────────
      "Illinois Income Tax withheld": fmt(stateWithheld),
      "Total payments and refundable credit": fmt(stateWithheld),

      // ── Step 6: Refund or amount owed ──────────────────────────────────────
      "Overpayment amount": fmt(refundAmt),
      "Refunded to you": fmt(refundAmt),
      "Amount you owe": fmt(owedAmt),
    },
  };
};
