// src/nra/dual-status.ts
import type { TaxpayerData } from "../schema.js";
import type { DualStatusAllocation } from "./types.js";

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

export function allocateDualStatusIncome(data: TaxpayerData): DualStatusAllocation {
  const changeDate = data.residency_change_date ?? "";
  // Parse 0-indexed month from the date string (e.g., "2025-10-01" → month=9)
  const parsedMonth = new Date(changeDate + "T00:00:00Z").getUTCMonth(); // 0-indexed
  // NR months = month index (Jan change → 0 NR months, Oct change → 9 NR months)
  const nrMonths = parsedMonth;
  const residentMonths = 12 - nrMonths;

  // Sum W-2 wages and withheld
  const totalWages = data.income.w2.reduce((sum, w) => sum + w.wages, 0);
  const totalWithheld = data.income.w2.reduce((sum, w) => sum + w.federal_withheld, 0);

  // Sum other income
  const totalInterest = data.income["1099_int"].reduce((sum, f) => sum + f.amount, 0);
  const totalDividends = data.income["1099_div"].reduce((sum, f) => sum + (f.ordinary ?? 0), 0);
  const totalOther = totalInterest + totalDividends;

  // Proportional allocation
  const nrRatio = nrMonths / 12;
  const residentRatio = residentMonths / 12;

  const nrWages = totalWages * nrRatio;
  const residentWages = totalWages * residentRatio;

  const nrOther = totalOther * nrRatio;
  const residentOther = totalOther * residentRatio;

  const nrIncome = nrWages + nrOther;
  const residentIncome = residentWages + residentOther;

  // NR portion: no standard deduction
  const nrTax = computeTax(nrIncome);

  // Resident portion: standard deduction prorated by months
  const STANDARD_DEDUCTION_SINGLE = 15000;
  const proratedDeduction = STANDARD_DEDUCTION_SINGLE * (residentMonths / 12);
  const residentTaxableIncome = Math.max(0, residentIncome - proratedDeduction);
  const residentTax = computeTax(residentTaxableIncome);

  const totalTax = nrTax + residentTax;
  const refundOrOwed = totalWithheld - totalTax;

  return {
    nr_portion: {
      months: nrMonths,
      us_sourced_income: nrIncome,
      tax: nrTax,
    },
    resident_portion: {
      months: residentMonths,
      worldwide_income: residentIncome,
      tax: residentTax,
    },
    residency_change_date: changeDate,
    total_tax: totalTax,
    total_withheld: totalWithheld,
    refund_or_owed: refundOrOwed,
  };
}
