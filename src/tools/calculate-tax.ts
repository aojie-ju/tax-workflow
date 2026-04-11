import { loadTaxpayerData } from "../config.js";
import { calculateFederalTax } from "../tax-calculator.js";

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

export function handleCalculateTax(): CalculateTaxResult {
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

  return {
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
}
