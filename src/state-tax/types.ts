import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";

export interface StateTaxResult {
  state: string;
  state_name: string;
  residency_status: "full_year" | "part_year" | "non_resident";
  state_agi: number;
  state_taxable_income: number;
  state_tax: number;
  state_credits: number;
  state_tax_after_credits: number;
  state_withheld: number;
  state_refund_or_owed: number;
  effective_state_rate: number;
  requires_return: boolean;
  notes: string[];
}

export interface StateResidencyInfo {
  state: string;
  status: "full_year" | "part_year" | "non_resident";
  months_resided?: number;
  state_wages?: number;
}

export type StateCalculator = (
  data: TaxpayerData,
  federalResult: TaxResult,
  residency: StateResidencyInfo,
) => StateTaxResult;
