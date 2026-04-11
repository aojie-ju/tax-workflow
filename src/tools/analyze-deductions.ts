import { loadTaxpayerData } from "../config.js";
import { getStandardDeduction, computeAGI } from "../tax-calculator.js";

export interface AnalyzeDeductionsResult {
  recommendation: "standard" | "itemized";
  standard_deduction: number;
  itemized_total: number;
  savings_from_recommendation: number;
  itemized_breakdown: {
    mortgage_interest: number;
    state_local_taxes: number;
    salt_cap_applied: boolean;
    charitable: number;
    medical_above_floor: number;
  };
  above_the_line: {
    hsa_contributions: number;
    student_loan_interest: number;
    educator_expenses: number;
  };
  applicable_credits: {
    child_tax_credit: boolean;
    education_credits: boolean;
    retirement_savers_credit: boolean;
    energy_credits: boolean;
  };
}

export function handleAnalyzeDeductions(): AnalyzeDeductionsResult {
  const data = loadTaxpayerData();
  const { tax_year, filing_status, deductions, credits } = data;

  // Standard deduction
  const standardDeduction = getStandardDeduction(tax_year, filing_status);

  // AGI (needed for medical floor)
  const agi = computeAGI(data);

  // ── Itemized breakdown ───────────────────────────────────────────────────────

  const mortgageInterest = deductions.mortgage_interest ?? 0;

  const rawSalt = deductions.state_local_taxes ?? 0;
  const saltCapped = Math.min(rawSalt, 10000);
  const saltCapApplied = rawSalt > 10000;

  const charitable = (deductions.charitable_cash ?? 0) + (deductions.charitable_noncash ?? 0);

  const medicalFloor = agi * 0.075;
  const medicalAboveFloor = Math.max((deductions.medical_expenses ?? 0) - medicalFloor, 0);

  const itemizedTotal =
    mortgageInterest +
    saltCapped +
    charitable +
    medicalAboveFloor +
    (deductions.other_itemized ?? 0);

  // ── Above-the-line deductions ────────────────────────────────────────────────

  const hsaContributions = deductions.hsa_contributions ?? 0;
  const studentLoanInterest = Math.min(deductions.student_loan_interest ?? 0, 2500);
  const educatorExpenses = Math.min(deductions.educator_expenses ?? 0, 300);

  // ── Applicable credits ───────────────────────────────────────────────────────

  const childTaxCredit = credits.children.length > 0;
  const educationCreditsApplicable = credits.education.length > 0;
  const retirementSaversCredit = credits.retirement_savers;
  const energyCreditsApplicable = credits.energy_credits.length > 0;

  // ── Recommendation ───────────────────────────────────────────────────────────

  const recommendation: "standard" | "itemized" =
    itemizedTotal > standardDeduction ? "itemized" : "standard";

  const betterAmount = Math.max(standardDeduction, itemizedTotal);
  const worseAmount = Math.min(standardDeduction, itemizedTotal);
  const savingsFromRecommendation = Math.round((betterAmount - worseAmount) * 100) / 100;

  return {
    recommendation,
    standard_deduction: Math.round(standardDeduction * 100) / 100,
    itemized_total: Math.round(itemizedTotal * 100) / 100,
    savings_from_recommendation: savingsFromRecommendation,
    itemized_breakdown: {
      mortgage_interest: Math.round(mortgageInterest * 100) / 100,
      state_local_taxes: Math.round(saltCapped * 100) / 100,
      salt_cap_applied: saltCapApplied,
      charitable: Math.round(charitable * 100) / 100,
      medical_above_floor: Math.round(medicalAboveFloor * 100) / 100,
    },
    above_the_line: {
      hsa_contributions: Math.round(hsaContributions * 100) / 100,
      student_loan_interest: Math.round(studentLoanInterest * 100) / 100,
      educator_expenses: Math.round(educatorExpenses * 100) / 100,
    },
    applicable_credits: {
      child_tax_credit: childTaxCredit,
      education_credits: educationCreditsApplicable,
      retirement_savers_credit: retirementSaversCredit,
      energy_credits: energyCreditsApplicable,
    },
  };
}
