import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult, StateResidencyInfo } from "./types.js";

// ── IL-1040 Constants (2025) ──────────────────────────────────────────────────

const IL_FLAT_RATE = 0.0495;
const IL_PERSONAL_EXEMPTION = 2625;

// ── Main Calculator ───────────────────────────────────────────────────────────

/**
 * Illinois state income tax calculator (IL-1040, 2025).
 * Illinois uses a flat 4.95% rate applied to federal AGI minus personal exemptions.
 * There are no itemized deductions — only personal exemptions apply.
 */
export function calculateIllinoisTax(
  data: TaxpayerData,
  federalResult: TaxResult,
  residency: StateResidencyInfo,
): StateTaxResult {
  // ── State AGI ──────────────────────────────────────────────────────────────
  // For part-year or non-resident, use state_wages if provided; otherwise federal AGI
  const stateAgi =
    residency.status === "full_year"
      ? federalResult.agi
      : (residency.state_wages ?? federalResult.agi);

  // ── Personal Exemptions ────────────────────────────────────────────────────
  // $2,625 per filer (x2 for MFJ/QSS) + $2,625 per dependent
  const filingStatus = data.filing_status;
  const filerExemptions =
    filingStatus === "married_filing_jointly" || filingStatus === "qualifying_surviving_spouse"
      ? IL_PERSONAL_EXEMPTION * 2
      : IL_PERSONAL_EXEMPTION;
  const dependentExemptions = (data.dependents?.length ?? 0) * IL_PERSONAL_EXEMPTION;
  const totalExemptions = filerExemptions + dependentExemptions;

  // ── Taxable Income ────────────────────────────────────────────────────────
  const stateTaxableIncome = Math.max(stateAgi - totalExemptions, 0);

  // ── Tax ───────────────────────────────────────────────────────────────────
  const stateTax = Math.round(stateTaxableIncome * IL_FLAT_RATE * 100) / 100;

  // ── Credits ───────────────────────────────────────────────────────────────
  const stateCredits = 0;
  const stateTaxAfterCredits = Math.round(Math.max(stateTax - stateCredits, 0) * 100) / 100;

  // ── State Withheld ────────────────────────────────────────────────────────
  const stateWithheld = data.income.w2.reduce((sum, w) => sum + w.state_withheld, 0);
  const roundedStateWithheld = Math.round(stateWithheld * 100) / 100;

  // ── Refund / Owed ─────────────────────────────────────────────────────────
  const stateRefundOrOwed = roundedStateWithheld - stateTaxAfterCredits;
  const effectiveStateRate = stateAgi > 0 ? stateTaxAfterCredits / stateAgi : 0;

  return {
    state: "IL",
    state_name: "Illinois",
    residency_status: residency.status,
    state_agi: Math.round(stateAgi * 100) / 100,
    state_taxable_income: Math.round(stateTaxableIncome * 100) / 100,
    state_tax: stateTax,
    state_credits: stateCredits,
    state_tax_after_credits: stateTaxAfterCredits,
    state_withheld: roundedStateWithheld,
    state_refund_or_owed: stateRefundOrOwed,
    effective_state_rate: Math.round(effectiveStateRate * 10000) / 10000,
    requires_return: true,
    notes: ["Illinois flat rate: 4.95%"],
  };
}
