// src/nra/index.ts
import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { NRATaxResult } from "./types.js";
import { requiresForm8843 } from "./form-8843.js";
import { applyTreatyExemption } from "./treaty-benefits.js";
import { allocateDualStatusIncome } from "./dual-status.js";

// 2025 single federal tax brackets
const BRACKETS_SINGLE_2025 = [
  { min: 0, max: 11925, rate: 0.10 },
  { min: 11925, max: 48475, rate: 0.12 },
  { min: 48475, max: 103350, rate: 0.22 },
  { min: 103350, max: 197300, rate: 0.24 },
  { min: 197300, max: 250525, rate: 0.32 },
  { min: 250525, max: 626350, rate: 0.35 },
  { min: 626350, max: Infinity, rate: 0.37 },
];

function computeTax(income: number): number {
  if (income <= 0) return 0;
  let tax = 0;
  for (const bracket of BRACKETS_SINGLE_2025) {
    if (income <= bracket.min) break;
    const taxable = Math.min(income, bracket.max) - bracket.min;
    tax += taxable * bracket.rate;
  }
  return tax;
}

export function calculateNRATax(
  data: TaxpayerData,
  federalResult: TaxResult
): NRATaxResult | null {
  const residencyType = data.residency_type ?? "citizen";

  if (residencyType === "citizen" || residencyType === "resident_alien") {
    return null;
  }

  const needs8843 = requiresForm8843(data.visa_type);

  if (residencyType === "dual_status") {
    const allocation = allocateDualStatusIncome(data);
    const forms: string[] = ["1040", "1040-NR"];
    const mailForms: string[] = [];
    if (needs8843) {
      forms.push("Form 8843");
      mailForms.push("Form 8843");
    }

    const usIncome = allocation.nr_portion.us_sourced_income + allocation.resident_portion.worldwide_income;
    const tax = allocation.total_tax;
    const withheld = allocation.total_withheld;

    // Surface dual-status warnings (standard-deduction denial, §6013(g)
    // election guidance, treaty saving-clause reminders) on the returned
    // NRATaxResult so downstream review tooling can see them.
    const notes: string[] = [...(allocation.warnings ?? [])];

    return {
      form_type: "1040-dual-status",
      residency_type: "dual_status",
      us_sourced_income: usIncome,
      treaty_exemption: 0,
      taxable_income: usIncome,
      tax,
      credits: 0,
      total_tax: tax,
      total_withheld: withheld,
      refund_or_owed: withheld - tax,
      effective_rate: usIncome > 0 ? tax / usIncome : 0,
      forms_required: forms,
      mail_required_forms: mailForms,
      dual_status_allocation: allocation,
      notes,
    };
  }

  // non_resident_alien
  const wages = data.income.w2.reduce((sum, w) => sum + w.wages, 0);
  const interest = data.income["1099_int"].reduce((sum, f) => sum + f.amount, 0);
  const dividends = data.income["1099_div"].reduce((sum, f) => sum + (f.ordinary ?? 0), 0);
  const usSourcedncome = wages + interest + dividends;

  let treatyExemption = 0;
  const notes: string[] = [];
  if (data.treaty) {
    treatyExemption = applyTreatyExemption(usSourcedncome, data.treaty);
    notes.push(`Treaty exemption applied: ${treatyExemption} (${data.treaty.country} ${data.treaty.article})`);
  }

  const taxableIncome = Math.max(0, usSourcedncome - treatyExemption);
  const tax = computeTax(taxableIncome);
  const withheld = data.income.w2.reduce((sum, w) => sum + w.federal_withheld, 0);

  const forms: string[] = ["1040-NR"];
  const mailForms: string[] = [];
  if (needs8843) {
    forms.push("Form 8843");
    mailForms.push("Form 8843");
  }
  if (data.treaty) {
    forms.push("Form 8833");
  }

  return {
    form_type: "1040-NR",
    residency_type: "non_resident_alien",
    us_sourced_income: usSourcedncome,
    treaty_exemption: treatyExemption,
    taxable_income: taxableIncome,
    tax,
    credits: 0,
    total_tax: tax,
    total_withheld: withheld,
    refund_or_owed: withheld - tax,
    effective_rate: usSourcedncome > 0 ? tax / usSourcedncome : 0,
    forms_required: forms,
    mail_required_forms: mailForms,
    notes,
  };
}
