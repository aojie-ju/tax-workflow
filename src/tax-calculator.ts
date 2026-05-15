import { TaxpayerData } from "./schema.js";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TaxResult {
  agi: number;
  standard_deduction: number;
  itemized_deduction: number;
  deduction_used: number;
  taxable_income: number;
  bracket_tax: number;
  credits_applied: number;
  total_tax: number;
  total_withheld: number;
  refund_or_owed: number;
  effective_rate: number;
  // Capital-gains breakdown (Schedule D netting result)
  net_short_term_gain: number;       // signed
  net_long_term_gain: number;        // signed
  qualified_dividends: number;       // taxed at LTCG rate
  preferential_income: number;       // net LT gain + qualified div eligible for LTCG rates
  capital_loss_carryforward: number; // unused loss carried to next year (positive magnitude)
}

// ── Tax Brackets ──────────────────────────────────────────────────────────────

interface Bracket {
  min: number;
  max: number;
  rate: number;
}

const BRACKETS_2025: Record<string, Bracket[]> = {
  single: [
    { min: 0, max: 11925, rate: 0.10 },
    { min: 11925, max: 48475, rate: 0.12 },
    { min: 48475, max: 103350, rate: 0.22 },
    { min: 103350, max: 197300, rate: 0.24 },
    { min: 197300, max: 250525, rate: 0.32 },
    { min: 250525, max: 626350, rate: 0.35 },
    { min: 626350, max: Infinity, rate: 0.37 },
  ],
  married_filing_jointly: [
    { min: 0, max: 23850, rate: 0.10 },
    { min: 23850, max: 96950, rate: 0.12 },
    { min: 96950, max: 206700, rate: 0.22 },
    { min: 206700, max: 394600, rate: 0.24 },
    { min: 394600, max: 501050, rate: 0.32 },
    { min: 501050, max: 751600, rate: 0.35 },
    { min: 751600, max: Infinity, rate: 0.37 },
  ],
  married_filing_separately: [
    { min: 0, max: 11925, rate: 0.10 },
    { min: 11925, max: 48475, rate: 0.12 },
    { min: 48475, max: 103350, rate: 0.22 },
    { min: 103350, max: 197300, rate: 0.24 },
    { min: 197300, max: 250525, rate: 0.32 },
    { min: 250525, max: 375800, rate: 0.35 },
    { min: 375800, max: Infinity, rate: 0.37 },
  ],
  head_of_household: [
    { min: 0, max: 17000, rate: 0.10 },
    { min: 17000, max: 64850, rate: 0.12 },
    { min: 64850, max: 103350, rate: 0.22 },
    { min: 103350, max: 197300, rate: 0.24 },
    { min: 197300, max: 250500, rate: 0.32 },
    { min: 250500, max: 626350, rate: 0.35 },
    { min: 626350, max: Infinity, rate: 0.37 },
  ],
  qualifying_surviving_spouse: [
    { min: 0, max: 23850, rate: 0.10 },
    { min: 23850, max: 96950, rate: 0.12 },
    { min: 96950, max: 206700, rate: 0.22 },
    { min: 206700, max: 394600, rate: 0.24 },
    { min: 394600, max: 501050, rate: 0.32 },
    { min: 501050, max: 751600, rate: 0.35 },
    { min: 751600, max: Infinity, rate: 0.37 },
  ],
};

// ── Long-Term Capital Gain Brackets (2025) ────────────────────────────────────
// Preferential rate thresholds. Amounts up to zeroMax are taxed at 0%, up to
// fifteenMax at 15%, above at 20%. Brackets are applied to LT cap gains +
// qualified dividends, stacked on top of ordinary taxable income.

interface LTCGBrackets {
  zeroMax: number;
  fifteenMax: number;
}

const LTCG_BRACKETS_2025: Record<string, LTCGBrackets> = {
  single:                      { zeroMax: 48350,  fifteenMax: 533400 },
  married_filing_jointly:      { zeroMax: 96700,  fifteenMax: 600050 },
  married_filing_separately:   { zeroMax: 48350,  fifteenMax: 300000 },
  head_of_household:           { zeroMax: 64750,  fifteenMax: 566700 },
  qualifying_surviving_spouse: { zeroMax: 96700,  fifteenMax: 600050 },
};

// ── Standard Deductions ───────────────────────────────────────────────────────

const STANDARD_DEDUCTIONS_2025: Record<string, number> = {
  single: 15000,
  married_filing_jointly: 30000,
  married_filing_separately: 15000,
  head_of_household: 22500,
  qualifying_surviving_spouse: 30000,
};

/**
 * Returns the standard deduction for a given tax year and filing status.
 */
export function getStandardDeduction(taxYear: number, filingStatus: string): number {
  if (taxYear === 2025) {
    return STANDARD_DEDUCTIONS_2025[filingStatus] ?? 15000;
  }
  // Fallback: use 2025 values for other years (extend as needed)
  return STANDARD_DEDUCTIONS_2025[filingStatus] ?? 15000;
}

// ── Capital Gains (Schedule D Netting) ────────────────────────────────────────

export interface CapitalGainsBreakdown {
  /** Net short-term gain (positive) or loss (negative). */
  netShortTerm: number;
  /** Net long-term gain (positive) or loss (negative). */
  netLongTerm: number;
  /**
   * Amount that flows into AGI as ordinary income:
   *   - Net ST gain (when net total is a gain)
   *   - Or up to -$3,000 of capital loss (when net total is a loss)
   */
  ordinaryAmount: number;
  /** Amount eligible for LTCG preferential rates (always ≥ 0). */
  preferentialAmount: number;
  /** Unused capital loss carried forward to next year (positive magnitude). */
  carryforward: number;
}

/**
 * Implements Schedule D netting: net ST and LT separately, combine, then
 * categorize the result into ordinary vs. preferential buckets. Net capital
 * losses are limited to $3,000/year against ordinary income; remainder carries
 * forward (IRC §1211(b)).
 */
export function computeCapitalGains(data: TaxpayerData): CapitalGainsBreakdown {
  let longGain = 0, longLoss = 0, shortGain = 0, shortLoss = 0;
  for (const e of data.income["1099_b"]) {
    const g = e.proceeds - e.cost_basis;
    if (e.long_term) {
      if (g >= 0) longGain += g; else longLoss += -g;
    } else {
      if (g >= 0) shortGain += g; else shortLoss += -g;
    }
  }
  const netLT = longGain - longLoss;
  const netST = shortGain - shortLoss;
  const combined = netLT + netST;

  if (combined <= 0) {
    // Net loss — deductible up to $3,000/year against ordinary income.
    const deductible = Math.max(combined, -3000);
    const carryforward = deductible - combined; // positive (or 0 when fully deductible)
    return {
      netShortTerm: netST,
      netLongTerm: netLT,
      ordinaryAmount: deductible,
      preferentialAmount: 0,
      carryforward,
    };
  }

  // Net gain. Allocate between ordinary (ST) and preferential (LT) buckets,
  // respecting any cross-category offsets.
  if (netST >= 0 && netLT >= 0) {
    return { netShortTerm: netST, netLongTerm: netLT, ordinaryAmount: netST, preferentialAmount: netLT, carryforward: 0 };
  }
  if (netLT >= 0 && netST < 0) {
    // ST loss offsets LT gain; the surviving net is long-term preferential.
    return { netShortTerm: netST, netLongTerm: netLT, ordinaryAmount: 0, preferentialAmount: combined, carryforward: 0 };
  }
  // netLT < 0 && netST >= 0: LT loss offsets ST gain; surviving net is short-term ordinary.
  return { netShortTerm: netST, netLongTerm: netLT, ordinaryAmount: combined, preferentialAmount: 0, carryforward: 0 };
}

/** Sum of qualified dividends across all 1099-DIV entries. Eligible for LTCG rates. */
export function getQualifiedDividends(data: TaxpayerData): number {
  return data.income["1099_div"].reduce((sum, d) => sum + (d.qualified ?? 0), 0);
}

// ── AGI Computation ───────────────────────────────────────────────────────────

/**
 * Computes Adjusted Gross Income (AGI) by summing all income sources and
 * subtracting above-the-line deductions. Capital gains/losses are netted per
 * Schedule D; net losses are limited to $3,000/year against ordinary income.
 */
export function computeAGI(data: TaxpayerData): number {
  const { income, deductions } = data;

  // ── Income ────────────────────────────────────────────────────────────────

  // W-2 wages
  const wages = income.w2.reduce((sum, w) => sum + w.wages, 0);

  // 1099-NEC nonemployee compensation (self-employment income)
  const nec = income["1099_nec"].reduce((sum, f) => sum + f.nonemployee_compensation, 0);

  // 1099-INT interest income
  const interest = income["1099_int"].reduce((sum, f) => sum + f.amount, 0);

  // 1099-DIV ordinary dividends (box 1a — includes the qualified portion;
  // the preferential rate is applied later via the LTCG worksheet, not here).
  const dividends = income["1099_div"].reduce((sum, f) => sum + f.ordinary, 0);

  // 1099-B capital gains/losses — Schedule D netting, with $3,000 loss cap.
  const cg = computeCapitalGains(data);
  const capitalGains = cg.ordinaryAmount + cg.preferentialAmount;

  // 1099-R distributions (use taxable_amount if provided, else gross_distribution)
  const retirement = income["1099_r"].reduce(
    (sum, f) => sum + (f.taxable_amount ?? f.gross_distribution),
    0,
  );

  // SSA-1099: up to 85% of social security may be taxable (simplified: use 85%)
  const socialSecurity = income.ssa_1099.reduce((sum, f) => {
    const net = f.net_benefits - (f.repayment ?? 0);
    return sum + net * 0.85;
  }, 0);

  // Schedule E rental income (net: rents received minus deductible expenses)
  const rentalIncome = income.schedule_e_rental.reduce((sum, rental) => {
    const expenses =
      (rental.advertising ?? 0) +
      (rental.auto_travel ?? 0) +
      (rental.cleaning_maintenance ?? 0) +
      (rental.commissions ?? 0) +
      (rental.insurance ?? 0) +
      (rental.legal_professional ?? 0) +
      (rental.management_fees ?? 0) +
      (rental.mortgage_interest ?? 0) +
      (rental.other_interest ?? 0) +
      (rental.repairs ?? 0) +
      (rental.supplies ?? 0) +
      (rental.taxes ?? 0) +
      (rental.utilities ?? 0) +
      (rental.depreciation ?? 0) +
      (rental.other_expenses ?? 0);
    return sum + rental.rents_received - expenses;
  }, 0);

  const totalIncome = wages + nec + interest + dividends + capitalGains + retirement + socialSecurity + rentalIncome;

  // ── Above-the-Line Deductions ─────────────────────────────────────────────

  // HSA contributions (deductible)
  const hsaDeduction = deductions.hsa_contributions ?? 0;

  // Student loan interest capped at $2,500
  const studentLoanDeduction = Math.min(deductions.student_loan_interest ?? 0, 2500);

  // Educator expenses capped at $300
  const educatorDeduction = Math.min(deductions.educator_expenses ?? 0, 300);

  // 50% of self-employment tax (on NEC income)
  // SE tax = NEC * 0.9235 * 0.153 (simplified; full SE tax)
  const seTax = nec > 0 ? nec * 0.9235 * 0.153 : 0;
  const seDeduction = seTax * 0.5;

  const aboveTheLineDeductions = hsaDeduction + studentLoanDeduction + educatorDeduction + seDeduction;

  const agi = totalIncome - aboveTheLineDeductions;
  return Math.round(agi * 100) / 100;
}

// ── Bracket Tax Computation ───────────────────────────────────────────────────

function computeBracketTax(taxableIncome: number, filingStatus: string, taxYear: number): number {
  const brackets = BRACKETS_2025[filingStatus] ?? BRACKETS_2025["single"];
  let tax = 0;
  for (const bracket of brackets) {
    if (taxableIncome <= bracket.min) break;
    const taxableInBracket = Math.min(taxableIncome, bracket.max) - bracket.min;
    tax += taxableInBracket * bracket.rate;
  }
  return tax;
}

/**
 * Qualified Dividends and Capital Gain Tax Worksheet (Form 1040 instructions).
 * Splits taxable income into ordinary and preferential portions; taxes ordinary
 * at bracket rates and preferential at LTCG brackets (0/15/20%) stacked on top
 * of the ordinary portion.
 */
function computeFederalIncomeTax(
  taxableIncome: number,
  preferentialIncome: number,
  filingStatus: string,
  taxYear: number,
): number {
  if (taxableIncome <= 0) return 0;
  // Preferential income can't exceed taxable income (e.g., when itemized
  // deductions push taxable income below the gross preferential amount).
  const pref = Math.max(Math.min(preferentialIncome, taxableIncome), 0);
  const ordinary = taxableIncome - pref;

  const ordinaryTax = computeBracketTax(ordinary, filingStatus, taxYear);

  const lt = LTCG_BRACKETS_2025[filingStatus] ?? LTCG_BRACKETS_2025["single"];
  // Preferential income is "stacked" on top of ordinary income for LTCG bracket purposes.
  const stackStart = ordinary;
  const stackEnd = ordinary + pref;
  const zeroBand = Math.max(Math.min(stackEnd, lt.zeroMax) - Math.max(stackStart, 0), 0);
  const fifteenBand = Math.max(Math.min(stackEnd, lt.fifteenMax) - Math.max(stackStart, lt.zeroMax), 0);
  const twentyBand = Math.max(stackEnd - Math.max(stackStart, lt.fifteenMax), 0);
  const ltcgTax = fifteenBand * 0.15 + twentyBand * 0.20;

  return ordinaryTax + ltcgTax;
}

// ── Credits ───────────────────────────────────────────────────────────────────

function computeCredits(data: TaxpayerData, agi: number): number {
  const { credits, tax_year } = data;
  let totalCredits = 0;

  // Child Tax Credit: $2000 per qualifying child under 17, $500 for 17+
  for (const child of credits.children) {
    if (!child.qualifying && child.qualifying !== undefined) continue;
    const dob = new Date(child.date_of_birth);
    const taxYearEnd = new Date(`${tax_year}-12-31`);
    const ageAtYearEnd = taxYearEnd.getFullYear() - dob.getFullYear() -
      (taxYearEnd < new Date(taxYearEnd.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
    if (ageAtYearEnd < 17) {
      totalCredits += 2000;
    } else {
      totalCredits += 500;
    }
  }

  // Education credits
  for (const edu of credits.education) {
    if (edu.credit_type === "american_opportunity") {
      // AOTC: 100% of first $2000 + 25% of next $2000, max $2500
      const aotc = Math.min(edu.tuition_paid, 2000) + Math.min(Math.max(edu.tuition_paid - 2000, 0), 2000) * 0.25;
      totalCredits += Math.min(aotc, 2500);
    } else if (edu.credit_type === "lifetime_learning") {
      // LLC: 20% of up to $10,000, max $2000
      totalCredits += Math.min(edu.tuition_paid * 0.20, 2000);
    } else {
      // Default to AOTC-style if unspecified
      const aotc = Math.min(edu.tuition_paid, 2000) + Math.min(Math.max(edu.tuition_paid - 2000, 0), 2000) * 0.25;
      totalCredits += Math.min(aotc, 2500);
    }
  }

  // Retirement Savers Credit: $1000 (simplified, income limits apply in reality)
  if (credits.retirement_savers) {
    totalCredits += 1000;
  }

  // Energy credits: sum of all provided amounts
  for (const ec of credits.energy_credits) {
    totalCredits += ec.amount;
  }

  // Child and Dependent Care Credit
  if (credits.child_care) {
    // 20% of qualifying expenses up to $3000 (1 child) or $6000 (2+ children)
    const maxExpenses = 3000;
    totalCredits += Math.min(credits.child_care.qualifying_expenses, maxExpenses) * 0.20;
  }

  // Premium Tax Credit (direct value provided)
  if (credits.premium_tax_credit) {
    totalCredits += credits.premium_tax_credit;
  }

  return Math.round(totalCredits * 100) / 100;
}

// ── Main Federal Tax Calculator ───────────────────────────────────────────────

/**
 * Calculates federal income tax for the given taxpayer data.
 */
export function calculateFederalTax(data: TaxpayerData): TaxResult {
  const { tax_year, filing_status, income, deductions } = data;

  // Step 1: Compute AGI
  const agi = computeAGI(data);

  // Step 2: Standard deduction
  const standardDeduction = getStandardDeduction(tax_year, filing_status);

  // Step 3: Itemized deduction
  // SALT capped at $10,000
  const saltCapped = Math.min(deductions.state_local_taxes ?? 0, 10000);
  // Medical expenses: only amount exceeding 7.5% of AGI
  const medicalFloor = agi * 0.075;
  const medicalDeductible = Math.max((deductions.medical_expenses ?? 0) - medicalFloor, 0);
  const itemizedDeduction =
    (deductions.mortgage_interest ?? 0) +
    saltCapped +
    (deductions.charitable_cash ?? 0) +
    (deductions.charitable_noncash ?? 0) +
    medicalDeductible +
    (deductions.other_itemized ?? 0);

  // Step 4: Choose greater of standard or itemized
  const deductionUsed = Math.max(standardDeduction, itemizedDeduction);

  // Step 5: Taxable income (cannot be negative)
  const taxableIncome = Math.max(agi - deductionUsed, 0);

  // Step 6: Compute bracket tax using the Qualified Dividends and Capital Gain
  // Tax Worksheet — ordinary portion at bracket rates, preferential portion
  // (net LT gain + qualified dividends) at LTCG rates stacked on top.
  const cg = computeCapitalGains(data);
  const qualifiedDividends = getQualifiedDividends(data);
  const preferentialIncome = cg.preferentialAmount + qualifiedDividends;
  const bracketTax = computeFederalIncomeTax(taxableIncome, preferentialIncome, filing_status, tax_year);

  // Step 7: Credits
  const creditsApplied = computeCredits(data, agi);

  // Step 8: Total tax (cannot be negative)
  const totalTax = Math.max(bracketTax - creditsApplied, 0);

  // Step 9: Total withheld (W-2 + 1099 withholdings)
  const w2Withheld = income.w2.reduce((sum, w) => sum + w.federal_withheld, 0);
  const necWithheld = income["1099_nec"].reduce((sum, f) => sum + (f.federal_withheld ?? 0), 0);
  const intWithheld = income["1099_int"].reduce((sum, f) => sum + (f.federal_withheld ?? 0), 0);
  const divWithheld = income["1099_div"].reduce((sum, f) => sum + (f.federal_withheld ?? 0), 0);
  const bWithheld = income["1099_b"].reduce((sum, f) => sum + (f.federal_withheld ?? 0), 0);
  const rWithheld = income["1099_r"].reduce((sum, f) => sum + (f.federal_withheld ?? 0), 0);
  const totalWithheld = w2Withheld + necWithheld + intWithheld + divWithheld + bWithheld + rWithheld;

  // Step 10: Refund or owed (positive = refund, negative = owed)
  const refundOrOwed = totalWithheld - totalTax;

  // Step 11: Effective rate
  const effectiveRate = agi > 0 ? totalTax / agi : 0;

  return {
    agi: Math.round(agi * 100) / 100,
    standard_deduction: Math.round(standardDeduction * 100) / 100,
    itemized_deduction: Math.round(itemizedDeduction * 100) / 100,
    deduction_used: Math.round(deductionUsed * 100) / 100,
    taxable_income: Math.round(taxableIncome * 100) / 100,
    bracket_tax: Math.round(bracketTax * 100) / 100,
    credits_applied: Math.round(creditsApplied * 100) / 100,
    total_tax: Math.round(totalTax * 100) / 100,
    total_withheld: Math.round(totalWithheld * 100) / 100,
    refund_or_owed: Math.round(refundOrOwed * 100) / 100,
    effective_rate: Math.round(effectiveRate * 10000) / 10000,
    net_short_term_gain: Math.round(cg.netShortTerm * 100) / 100,
    net_long_term_gain: Math.round(cg.netLongTerm * 100) / 100,
    qualified_dividends: Math.round(qualifiedDividends * 100) / 100,
    preferential_income: Math.round(preferentialIncome * 100) / 100,
    capital_loss_carryforward: Math.round(cg.carryforward * 100) / 100,
  };
}
