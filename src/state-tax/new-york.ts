import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult, StateResidencyInfo } from "./types.js";

// ── NY IT-201 Tax Brackets (2025) ─────────────────────────────────────────────

interface Bracket {
  min: number;
  max: number;
  rate: number;
}

const NY_BRACKETS_SINGLE_2025: Bracket[] = [
  { min: 0,        max: 8500,     rate: 0.04   },
  { min: 8500,     max: 11700,    rate: 0.045  },
  { min: 11700,    max: 13900,    rate: 0.0525 },
  { min: 13900,    max: 80650,    rate: 0.0585 },
  { min: 80650,    max: 215400,   rate: 0.0625 },
  { min: 215400,   max: 1077550,  rate: 0.0685 },
  { min: 1077550,  max: 5000000,  rate: 0.0965 },
  { min: 5000000,  max: Infinity, rate: 0.109  },
];

const NY_BRACKETS_MFJ_2025: Bracket[] = [
  { min: 0,        max: 17150,    rate: 0.04   },
  { min: 17150,    max: 23600,    rate: 0.045  },
  { min: 23600,    max: 27900,    rate: 0.0525 },
  { min: 27900,    max: 161550,   rate: 0.0585 },
  { min: 161550,   max: 323200,   rate: 0.0625 },
  { min: 323200,   max: 2155350,  rate: 0.0685 },
  { min: 2155350,  max: 5000000,  rate: 0.0965 },
  { min: 5000000,  max: Infinity, rate: 0.109  },
];

// ── NYC Resident Tax Brackets (2025) ─────────────────────────────────────────

const NYC_BRACKETS: Bracket[] = [
  { min: 0,     max: 12000,    rate: 0.03078 },
  { min: 12000, max: 25000,    rate: 0.03762 },
  { min: 25000, max: 50000,    rate: 0.03819 },
  { min: 50000, max: Infinity, rate: 0.03876 },
];

// ── NY Standard Deductions (2025) ─────────────────────────────────────────────

const NY_STANDARD_DEDUCTION: Record<string, number> = {
  single: 8000,
  married_filing_jointly: 16050,
  married_filing_separately: 8000,
  head_of_household: 11200,
  qualifying_surviving_spouse: 16050,
};

// ── NYC ZIP Code Prefixes ─────────────────────────────────────────────────────

const NYC_ZIP_PREFIXES = ["100", "101", "102", "103", "104", "110", "111", "112", "113", "114", "116"];

// ── Helpers ───────────────────────────────────────────────────────────────────

function getBrackets(filingStatus: string): Bracket[] {
  if (filingStatus === "married_filing_jointly") return NY_BRACKETS_MFJ_2025;
  return NY_BRACKETS_SINGLE_2025;
}

function computeBracketTax(income: number, brackets: Bracket[]): number {
  let tax = 0;
  for (const bracket of brackets) {
    if (income <= bracket.min) break;
    const taxable = Math.min(income, bracket.max) - bracket.min;
    tax += taxable * bracket.rate;
  }
  return tax;
}

function isNycResident(zip: string): boolean {
  const prefix = zip.slice(0, 3);
  return NYC_ZIP_PREFIXES.includes(prefix);
}

// ── Main Calculator ───────────────────────────────────────────────────────────

/**
 * New York state income tax calculator (NY IT-201, 2025).
 * Implements 8-bracket progressive rates, NY standard deduction,
 * and NYC resident surcharge for taxpayers with NYC ZIP codes.
 */
export function calculateNewYorkTax(
  data: TaxpayerData,
  federalResult: TaxResult,
  residency: StateResidencyInfo,
): StateTaxResult {
  // ── State AGI ──────────────────────────────────────────────────────────────
  const stateAgi =
    residency.status === "full_year"
      ? federalResult.agi
      : (residency.state_wages ?? federalResult.agi);

  // ── Standard Deduction ────────────────────────────────────────────────────
  const filingStatus = data.filing_status;
  const standardDeduction = NY_STANDARD_DEDUCTION[filingStatus] ?? 8000;

  // ── Taxable Income ────────────────────────────────────────────────────────
  const stateTaxableIncome = Math.max(stateAgi - standardDeduction, 0);

  // ── NY Bracket Tax ────────────────────────────────────────────────────────
  const brackets = getBrackets(filingStatus);
  const bracketTax = computeBracketTax(stateTaxableIncome, brackets);
  const stateTax = Math.round(bracketTax * 100) / 100;

  // ── NYC Resident Surcharge ────────────────────────────────────────────────
  const notes: string[] = [];
  let nycTax = 0;
  const zip = data.address.zip;
  if (isNycResident(zip)) {
    nycTax = computeBracketTax(stateTaxableIncome, NYC_BRACKETS);
    nycTax = Math.round(nycTax * 100) / 100;
    notes.push(`NYC resident tax applied: $${nycTax.toFixed(2)}`);
  }

  // ── State Withheld ────────────────────────────────────────────────────────
  const stateWithheld = data.income.w2.reduce((sum, w) => sum + w.state_withheld, 0);
  const roundedStateWithheld = Math.round(stateWithheld * 100) / 100;

  // ── Final Calculations ────────────────────────────────────────────────────
  const stateCredits = 0;
  const totalStateTax = Math.round((stateTax + nycTax) * 100) / 100;
  const stateTaxAfterCredits = Math.max(totalStateTax - stateCredits, 0);
  const stateRefundOrOwed = roundedStateWithheld - stateTaxAfterCredits;
  const effectiveStateRate = stateAgi > 0 ? stateTaxAfterCredits / stateAgi : 0;

  return {
    state: "NY",
    state_name: "New York",
    residency_status: residency.status,
    state_agi: Math.round(stateAgi * 100) / 100,
    state_taxable_income: Math.round(stateTaxableIncome * 100) / 100,
    state_tax: stateTax,
    state_credits: stateCredits,
    state_tax_after_credits: Math.round(stateTaxAfterCredits * 100) / 100,
    state_withheld: roundedStateWithheld,
    state_refund_or_owed: Math.round(stateRefundOrOwed * 100) / 100,
    effective_state_rate: Math.round(effectiveStateRate * 10000) / 10000,
    requires_return: true,
    notes,
  };
}
