// tests/tax-calculator.test.ts
import { describe, it, expect } from "vitest";
import { calculateFederalTax, getStandardDeduction, computeAGI } from "../src/tax-calculator.js";
import validTaxpayer from "./fixtures/valid-taxpayer.json";
import minimalTaxpayer from "./fixtures/minimal-taxpayer.json";
import { taxpayerSchema } from "../src/schema.js";

const valid = taxpayerSchema.parse(validTaxpayer);
const minimal = taxpayerSchema.parse(minimalTaxpayer);

describe("getStandardDeduction", () => {
  it("returns correct 2025 standard deduction for single filer", () => {
    const result = getStandardDeduction(2025, "single");
    expect(result).toBe(15000);
  });

  it("returns correct 2025 standard deduction for married filing jointly", () => {
    const result = getStandardDeduction(2025, "married_filing_jointly");
    expect(result).toBe(30000);
  });
});

describe("computeAGI", () => {
  it("computes AGI for W-2 + interest + dividends", () => {
    const agi = computeAGI(valid);
    // W-2: 85000, 1099-INT: 250, 1099-DIV ordinary: 500, minus HSA: 3600, minus student loan: 2500
    expect(agi).toBe(85000 + 250 + 500 - 3600 - 2500);
  });

  it("computes AGI for W-2 only", () => {
    const agi = computeAGI(minimal);
    expect(agi).toBe(65000);
  });
});

describe("calculateFederalTax", () => {
  it("computes federal tax for single filer with standard deduction", () => {
    const result = calculateFederalTax(minimal);
    expect(result.agi).toBe(65000);
    expect(result.taxable_income).toBeGreaterThan(0);
    expect(result.total_tax).toBeGreaterThan(0);
    expect(result.effective_rate).toBeGreaterThan(0);
    expect(result.effective_rate).toBeLessThan(0.25);
    expect(typeof result.refund_or_owed).toBe("number");
  });

  it("accounts for withholdings in refund calculation", () => {
    const result = calculateFederalTax(minimal);
    // Federal withheld: 9000
    expect(result.total_withheld).toBe(9000);
    expect(result.refund_or_owed).toBe(result.total_withheld - result.total_tax);
  });

  it("computes tax for filer with multiple income sources", () => {
    const result = calculateFederalTax(valid);
    expect(result.agi).toBe(85000 + 250 + 500 - 3600 - 2500);
    expect(result.total_withheld).toBe(12000);
  });
});
