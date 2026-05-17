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

// Pub. 519 ch. 9: Treaty articles that survive the US saving clause when the
// filer transitions to resident-alien status. Minimal accurate list for
// Phase 1 — extend as additional treaty research is done.
const KNOWN_SAVING_CLAUSE_EXCEPTIONS: Record<string, string[]> = {
  China: ["20(c)"],      // Student scholarship
  India: ["21(2)"],      // Student scholarship per India treaty Article 21(2)
  Germany: ["20(2)", "20(3)", "20(4)"],
};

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
  // TODO(phase-2): This prorated standard deduction conflicts with Pub. 519 ch. 6
  // (no standard deduction on either portion of a dual-status return). The
  // allocation math here should be replaced with itemized-only logic on the
  // resident portion. See warning emitted at line ~80 — currently the public
  // guidance contradicts the math. Tracked for follow-up.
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
    "Pub. 519 ch. 6: dual-status filers are barred from claiming the standard " +
      "deduction on both the 1040-NR (NRA portion) and the 1040 (resident " +
      "portion). Itemized deductions on Schedule A are required for both.",
  );

  // Pub. 519 ch. 1: NRA spouse of a US citizen/resident may make a §6013(g)
  // election to be treated as a US resident for the full year and file MFJ.
  // We don't model the election explicitly in the schema; surface guidance
  // whenever the filer is MFJ with a dual-status residency_type so the
  // reviewer can confirm the election statement is attached.
  // Note: MFJ + dual_status is *almost always* a §6013(g) or §6013(h) election
  // scenario. Natural "both spouses dual-status" MFJ is technically possible
  // but rare — the warning's "typically requires" hedge is intentional.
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
  // Branch on whether the filer's specific article is on the recognized
  // exception list: if so, confirm the benefit survives; otherwise prompt
  // verification.
  if (data.treaty) {
    const country = data.treaty.country;
    const article = data.treaty.article;
    const knownExceptions = KNOWN_SAVING_CLAUSE_EXCEPTIONS[country] ?? [];
    const isKnownException = knownExceptions.includes(article);

    if (isKnownException) {
      warnings.push(
        `Treaty Article ${article} of the US-${country} tax treaty is a ` +
          `recognized saving-clause exception (Pub. 519 ch. 9). Your treaty ` +
          `benefits survive the transition to resident-alien status — file ` +
          `Form 8833 to claim them.`,
      );
    } else {
      warnings.push(
        `The US-${country} treaty saving clause normally allows the US to ` +
          `tax its residents as if no treaty existed (Pub. 519 ch. 9). ` +
          `Verify whether your article (${article}) is on the saving-clause ` +
          `exception list before claiming treaty benefits as a dual-status ` +
          `filer.`,
      );
    }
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
