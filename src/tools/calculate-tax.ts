import { loadTaxpayerData } from "../config.js";
import { calculateFederalTax } from "../tax-calculator.js";
import { calculateStateTax } from "../state-tax/index.js";
import type { StateTaxResult } from "../state-tax/types.js";
import { calculateNRATax } from "../nra/index.js";
import type { NRATaxResult } from "../nra/types.js";
import { detectErroneousFicaWithholding } from "../fica-refund.js";

export interface CalculateTaxResult {
  tax_year: number;
  filing_status: string;
  agi: number;
  deduction_used: "standard" | "itemized";
  deduction_amount: number;
  taxable_income: number;
  bracket_tax: number;
  credits_applied: number;
  total_tax: number;
  total_withheld: number;
  refund_or_owed: number;
  effective_rate: number;
  summary: string;
}

export type FicaRefundCheck =
  | { flagged: false }
  | {
      flagged: true;
      amount: number;
      message: string;
      employer_count: number;
    };

export function handleCalculateTax(): {
  federal: CalculateTaxResult;
  states: StateTaxResult[];
  combined_refund_or_owed: number;
  nra: NRATaxResult | null;
  fica_refund_check: FicaRefundCheck;
} {
  const data = loadTaxpayerData();
  const result = calculateFederalTax(data);

  const deductionUsed: "standard" | "itemized" =
    result.itemized_deduction > result.standard_deduction ? "itemized" : "standard";

  const refundOrOwedLabel =
    result.refund_or_owed >= 0
      ? `refund of $${result.refund_or_owed.toLocaleString()}`
      : `amount owed of $${Math.abs(result.refund_or_owed).toLocaleString()}`;

  const summary =
    `Tax year ${data.tax_year} | Filing status: ${data.filing_status} | ` +
    `AGI: $${result.agi.toLocaleString()} | Taxable income: $${result.taxable_income.toLocaleString()} | ` +
    `Total tax: $${result.total_tax.toLocaleString()} | ` +
    `Effective rate: ${(result.effective_rate * 100).toFixed(2)}% | ` +
    `Expected ${refundOrOwedLabel}`;

  const federal: CalculateTaxResult = {
    tax_year: data.tax_year,
    filing_status: data.filing_status,
    agi: result.agi,
    deduction_used: deductionUsed,
    deduction_amount: result.deduction_used,
    taxable_income: result.taxable_income,
    bracket_tax: result.bracket_tax,
    credits_applied: result.credits_applied,
    total_tax: result.total_tax,
    total_withheld: result.total_withheld,
    refund_or_owed: result.refund_or_owed,
    effective_rate: result.effective_rate,
    summary,
  };

  const stateEntries = data.state_residency.length > 0
    ? data.state_residency.map((r) => r.state)
    : (data.states_filed ?? []);

  const states: StateTaxResult[] = stateEntries.map((stateCode) =>
    calculateStateTax(stateCode, data, result),
  );

  const nraResult = calculateNRATax(data, result);

  const federalRefundOrOwed = nraResult !== null ? nraResult.refund_or_owed : result.refund_or_owed;
  const combinedRefundOrOwed = Math.round(
    (federalRefundOrOwed + states.reduce((s, st) => s + st.state_refund_or_owed, 0)) * 100,
  ) / 100;

  const ficaDetection = detectErroneousFicaWithholding(data);
  const fica_refund_check: FicaRefundCheck = ficaDetection.eligible
    ? {
        flagged: true,
        amount: ficaDetection.total_erroneous_amount,
        message:
          ficaDetection.reason +
          " You can file Form 843 + 8316 to recover this.",
        employer_count: ficaDetection.employers.length,
      }
    : { flagged: false };

  return {
    federal,
    states,
    combined_refund_or_owed: combinedRefundOrOwed,
    nra: nraResult,
    fica_refund_check,
  };
}
