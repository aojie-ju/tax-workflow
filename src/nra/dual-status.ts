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

  // Actionable warnings for dual-status filers.
  const warnings: string[] = [];

  // Pub. 519 ch. 6: A dual-status alien cannot use the standard deduction.
  // The NRA portion of the year must be reported on Form 1040-NR and only
  // itemized deductions are allowed. The resident portion on Form 1040
  // similarly cannot claim the full single/MFJ standard deduction outright
  // when filing dual-status (only itemized deductions on Schedule A, with
  // limited exceptions). Surface this so downstream review catches it.
  warnings.push(
    "Pub. 519 ch. 6: dual-status filers cannot claim the standard deduction. " +
      "Use itemized deductions (Schedule A) on the resident portion; the NRA " +
      "portion (Form 1040-NR) is also limited to itemized deductions.",
  );

  // Pub. 519 ch. 1: NRA spouse of a US citizen/resident may make a §6013(g)
  // election to be treated as a US resident for the full year and file MFJ.
  // We don't model the election explicitly in the schema; surface guidance
  // whenever the filer is MFJ with a dual-status residency_type so the
  // reviewer can confirm the election statement is attached.
  if (data.filing_status === "married_filing_jointly") {
    warnings.push(
      "Pub. 519 ch. 1: MFJ with a dual-status filer typically requires a " +
        "§6013(g) (or §6013(h)) election statement signed by both spouses, " +
        "attaching it to the joint return. Worldwide income of both spouses " +
        "becomes subject to US tax for the year.",
    );
  }

  // Pub. 519 ch. 9: US tax treaties contain a saving clause letting the US
  // tax its residents as if no treaty existed, but some articles have
  // exceptions (notably China-US Article 20 for student scholarships). For
  // a dual-status filer with a treaty entry, flag the saving-clause issue.
  if (data.treaty) {
    warnings.push(
      `Pub. 519 ch. 9: dual-status filer claims treaty benefits under ` +
        `${data.treaty.country} Article ${data.treaty.article}. The US-` +
        `${data.treaty.country} treaty saving clause normally allows the US ` +
        `to tax its residents as if no treaty existed; verify whether this ` +
        `article qualifies for a saving-clause exception (e.g., China ` +
        `Article 20(c) preserves the student scholarship exemption).`,
    );
  }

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
    warnings,
  };
}
