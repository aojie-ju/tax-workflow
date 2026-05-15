import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";

export interface SPTResult {
  meets_spt: boolean;
  weighted_days: number;
  current_year_days: number;
  is_exempt: boolean;
  exempt_reason?: string;
  recommendation: "resident_alien" | "non_resident_alien";
  details: string;
}

export interface DualStatusAllocation {
  nr_portion: { months: number; us_sourced_income: number; tax: number; };
  resident_portion: { months: number; worldwide_income: number; tax: number; };
  residency_change_date: string;
  total_tax: number;
  total_withheld: number;
  refund_or_owed: number;
  /**
   * Actionable warnings raised by dual-status allocation, e.g., the standard-
   * deduction denial on the NRA portion (Pub. 519 ch. 6), the §6013(g)
   * election requirement for an NRA spouse filing jointly (Pub. 519 ch. 1),
   * or treaty saving-clause exception reminders (Pub. 519 ch. 9).
   * Optional so existing consumers of allocation results stay compatible.
   */
  warnings?: string[];
}

export interface TreatyBenefit {
  country: string;
  article: string;
  benefit_type: string;
  exempt_amount: number;
  description: string;
}

export interface NRATaxResult {
  form_type: "1040-NR" | "1040-dual-status";
  residency_type: string;
  us_sourced_income: number;
  treaty_exemption: number;
  taxable_income: number;
  tax: number;
  credits: number;
  total_tax: number;
  total_withheld: number;
  refund_or_owed: number;
  effective_rate: number;
  forms_required: string[];
  mail_required_forms: string[];
  dual_status_allocation?: DualStatusAllocation;
  notes: string[];
}
