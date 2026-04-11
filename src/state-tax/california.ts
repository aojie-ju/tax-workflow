import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult, StateResidencyInfo } from "./types.js";

// ── CA 540 Tax Brackets (2025) ────────────────────────────────────────────────

interface Bracket {
  min: number;
  max: number;
  rate: number;
}

const CA_BRACKETS_SINGLE_2025: Bracket[] = [
  { min: 0,       max: 10412,   rate: 0.01  },
  { min: 10412,   max: 24684,   rate: 0.02  },
  { min: 24684,   max: 38959,   rate: 0.04  },
  { min: 38959,   max: 54081,   rate: 0.06  },
  { min: 54081,   max: 68350,   rate: 0.08  },
  { min: 68350,   max: 349137,  rate: 0.093 },
  { min: 349137,  max: 418961,  rate: 0.103 },
  { min: 418961,  max: 698271,  rate: 0.113 },
  { min: 698271,  max: Infinity, rate: 0.123 },
];

// MFJ brackets: double the thresholds of single
const CA_BRACKETS_MFJ_2025: Bracket[] = CA_BRACKETS_SINGLE_2025.map((b) => ({
  min: b.min * 2,
  max: b.max === Infinity ? Infinity : b.max * 2,
  rate: b.rate,
}));

// ── CA Standard Deductions (2025) ─────────────────────────────────────────────

const CA_STANDARD_DEDUCTION: Record<string, number> = {
  single: 5540,
  married_filing_jointly: 11080,
  married_filing_separately: 5540,
  head_of_household: 11080,
};

// ── CA Renter's Credit (2025) ─────────────────────────────────────────────────

const CA_RENTERS_CREDIT_AGI_LIMIT_SINGLE = 50746;
const CA_RENTERS_CREDIT_AGI_LIMIT_MFJ = 101492;
const CA_RENTERS_CREDIT_SINGLE = 60;
const CA_RENTERS_CREDIT_MFJ = 120;

// ── Mental Health Services Tax ────────────────────────────────────────────────

const MENTAL_HEALTH_THRESHOLD = 1_000_000;
const MENTAL_HEALTH_RATE = 0.01;

// ── Helpers ───────────────────────────────────────────────────────────────────

function getBrackets(filingStatus: string): Bracket[] {
  if (filingStatus === "married_filing_jointly") return CA_BRACKETS_MFJ_2025;
  return CA_BRACKETS_SINGLE_2025;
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

// ── Main Calculator ───────────────────────────────────────────────────────────

/**
 * California state income tax calculator (CA 540, 2025).
 * Implements 9-bracket progressive rates, standard deduction,
 * Mental Health Services Tax surcharge, and renter's credit.
 */
export function calculateCaliforniaTax(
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

  // ── Standard Deduction ────────────────────────────────────────────────────
  const filingStatus = data.filing_status;
  const standardDeduction = CA_STANDARD_DEDUCTION[filingStatus] ?? 5540;

  // ── Taxable Income ────────────────────────────────────────────────────────
  const stateTaxableIncome = Math.max(stateAgi - standardDeduction, 0);

  // ── Bracket Tax ───────────────────────────────────────────────────────────
  const brackets = getBrackets(filingStatus);
  const bracketTax = computeBracketTax(stateTaxableIncome, brackets);

  // ── Mental Health Services Tax ────────────────────────────────────────────
  const notes: string[] = [];
  let mentalHealthTax = 0;
  if (stateAgi > MENTAL_HEALTH_THRESHOLD) {
    mentalHealthTax = (stateAgi - MENTAL_HEALTH_THRESHOLD) * MENTAL_HEALTH_RATE;
    notes.push(
      `Mental Health Services Tax (1% on income over $1M): $${Math.round(mentalHealthTax * 100) / 100}`,
    );
  }

  const stateTax = Math.round((bracketTax + mentalHealthTax) * 100) / 100;

  // ── Credits ───────────────────────────────────────────────────────────────
  // CA renter's credit (no income verification — standard check only on AGI limit)
  let rentersCredit = 0;
  if (filingStatus === "married_filing_jointly") {
    if (stateAgi < CA_RENTERS_CREDIT_AGI_LIMIT_MFJ) {
      rentersCredit = CA_RENTERS_CREDIT_MFJ;
    }
  } else {
    if (stateAgi < CA_RENTERS_CREDIT_AGI_LIMIT_SINGLE) {
      rentersCredit = CA_RENTERS_CREDIT_SINGLE;
    }
  }
  const stateCredits = rentersCredit;

  // ── Final Calculations ────────────────────────────────────────────────────
  // Round each field before deriving dependent values so that arithmetic
  // relationships hold exactly on the returned object (e.g. refund = withheld - tax).
  const roundedStateTaxAfterCredits =
    Math.round(Math.max(stateTax - stateCredits, 0) * 100) / 100;

  // State withheld from W-2s
  const stateWithheld = data.income.w2.reduce((sum, w) => sum + w.state_withheld, 0);
  const roundedStateWithheld = Math.round(stateWithheld * 100) / 100;

  // Compute refund/owed from already-rounded components.
  // Do NOT further round this value — the identity
  //   state_refund_or_owed === state_withheld - state_tax_after_credits
  // must hold exactly (same floating-point result), matching what callers expect.
  const stateRefundOrOwed = roundedStateWithheld - roundedStateTaxAfterCredits;
  const effectiveStateRate =
    stateAgi > 0 ? roundedStateTaxAfterCredits / stateAgi : 0;

  return {
    state: "CA",
    state_name: "California",
    residency_status: residency.status,
    state_agi: Math.round(stateAgi * 100) / 100,
    state_taxable_income: Math.round(stateTaxableIncome * 100) / 100,
    state_tax: stateTax,
    state_credits: Math.round(stateCredits * 100) / 100,
    state_tax_after_credits: roundedStateTaxAfterCredits,
    state_withheld: roundedStateWithheld,
    state_refund_or_owed: stateRefundOrOwed,
    effective_state_rate: Math.round(effectiveStateRate * 10000) / 10000,
    requires_return: true,
    notes,
  };
}
