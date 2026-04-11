import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult, StateResidencyInfo } from "./types.js";
import { calculateCaliforniaTax } from "./california.js";
import { calculateNewYorkTax } from "./new-york.js";
import { calculateIllinoisTax } from "./illinois.js";

export type { StateTaxResult, StateResidencyInfo, StateCalculator } from "./types.js";

const NO_TAX_STATES = ["TX", "FL", "AK", "NV", "SD", "WA", "WY"] as const;
const SUPPORTED_STATES = ["CA", "NY", "IL"] as const;

const NO_TAX_STATE_NAMES: Record<string, string> = {
  TX: "Texas",
  FL: "Florida",
  AK: "Alaska",
  NV: "Nevada",
  SD: "South Dakota",
  WA: "Washington",
  WY: "Wyoming",
};

/**
 * Returns the list of states with no income tax.
 */
export function getNoTaxStates(): string[] {
  return [...NO_TAX_STATES];
}

/**
 * Returns the list of states with full calculator support.
 */
export function getSupportedStates(): string[] {
  return [...SUPPORTED_STATES];
}

/**
 * Routes a state code to the appropriate state tax calculator.
 * - No-tax states: returns requires_return: false with zero tax
 * - Supported states (CA, NY, IL): delegates to the state calculator
 * - Unsupported states: returns requires_return: true with a note about the API
 */
export function calculateStateTax(
  stateCode: string,
  data: TaxpayerData,
  federalResult: TaxResult,
): StateTaxResult {
  const code = stateCode.toUpperCase();

  // Look up residency info from data.state_residency, falling back to full_year
  const residency: StateResidencyInfo = data.state_residency.find(
    (r) => r.state.toUpperCase() === code,
  ) ?? { state: code, status: "full_year" };

  // No-income-tax states
  if ((NO_TAX_STATES as readonly string[]).includes(code)) {
    const stateWithheld = data.income.w2.reduce((sum, w) => sum + w.state_withheld, 0);
    return {
      state: code,
      state_name: NO_TAX_STATE_NAMES[code] ?? code,
      residency_status: residency.status,
      state_agi: federalResult.agi,
      state_taxable_income: 0,
      state_tax: 0,
      state_credits: 0,
      state_tax_after_credits: 0,
      state_withheld: Math.round(stateWithheld * 100) / 100,
      state_refund_or_owed: Math.round(stateWithheld * 100) / 100,
      effective_state_rate: 0,
      requires_return: false,
      notes: [`${NO_TAX_STATE_NAMES[code] ?? code} has no state income tax.`],
    };
  }

  // Supported states with calculators
  if (code === "CA") {
    return calculateCaliforniaTax(data, federalResult, residency);
  }
  if (code === "NY") {
    return calculateNewYorkTax(data, federalResult, residency);
  }
  if (code === "IL") {
    return calculateIllinoisTax(data, federalResult, residency);
  }

  // Unsupported states
  return {
    state: code,
    state_name: code,
    residency_status: residency.status,
    state_agi: federalResult.agi,
    state_taxable_income: federalResult.agi,
    state_tax: 0,
    state_credits: 0,
    state_tax_after_credits: 0,
    state_withheld: 0,
    state_refund_or_owed: 0,
    effective_state_rate: 0,
    requires_return: true,
    notes: [
      `State tax calculation for ${code} is not yet supported. Please consult your state tax authority or a tax professional. Full multi-state API support is planned.`,
    ],
  };
}
