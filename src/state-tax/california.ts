import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult, StateResidencyInfo } from "./types.js";

/**
 * California state income tax stub calculator.
 * Uses a flat 5% rate as a placeholder estimate.
 * Will be replaced with accurate CA tax brackets in Task 3.
 */
export function calculateCaliforniaTax(
  data: TaxpayerData,
  federalResult: TaxResult,
  residency: StateResidencyInfo,
): StateTaxResult {
  const STATE_RATE = 0.05;

  // State withheld from W-2s
  const stateWithheld = data.income.w2.reduce((sum, w) => sum + w.state_withheld, 0);

  // For part_year or non_resident, use state_wages if provided; otherwise use federal AGI
  const stateAgi =
    residency.status === "full_year"
      ? federalResult.agi
      : (residency.state_wages ?? federalResult.agi);

  const stateTaxableIncome = Math.max(stateAgi, 0);
  const stateTax = Math.round(stateTaxableIncome * STATE_RATE * 100) / 100;
  const stateCredits = 0;
  const stateTaxAfterCredits = Math.max(stateTax - stateCredits, 0);
  const stateRefundOrOwed = stateWithheld - stateTaxAfterCredits;
  const effectiveStateRate = stateAgi > 0 ? stateTaxAfterCredits / stateAgi : 0;

  return {
    state: "CA",
    state_name: "California",
    residency_status: residency.status,
    state_agi: Math.round(stateAgi * 100) / 100,
    state_taxable_income: Math.round(stateTaxableIncome * 100) / 100,
    state_tax: stateTax,
    state_credits: stateCredits,
    state_tax_after_credits: Math.round(stateTaxAfterCredits * 100) / 100,
    state_withheld: Math.round(stateWithheld * 100) / 100,
    state_refund_or_owed: Math.round(stateRefundOrOwed * 100) / 100,
    effective_state_rate: Math.round(effectiveStateRate * 10000) / 10000,
    requires_return: true,
    notes: [
      "Stub calculator: using flat 5% rate as placeholder. Full CA tax brackets coming in Task 3.",
    ],
  };
}
