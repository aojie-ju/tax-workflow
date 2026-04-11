// tests/nra/dual-status.test.ts
import { describe, it, expect } from "vitest";
import { allocateDualStatusIncome } from "../../src/nra/dual-status.js";
import type { TaxpayerData } from "../../src/schema.js";

const mockData = {
  tax_year: 2025,
  residency_change_date: "2025-10-01",
  filing_status: "single",
  income: {
    w2: [{ wages: 120000, federal_withheld: 18000, state_withheld: 6000 }],
    "1099_nec": [],
    "1099_int": [{ amount: 500 }],
    "1099_div": [],
    "1099_b": [],
    "1099_r": [],
    ssa_1099: [],
    schedule_e_rental: [],
  },
  deductions: {
    mortgage_interest: 0,
    state_local_taxes: 6000,
    charitable_cash: 0,
    charitable_noncash: 0,
    medical_expenses: 0,
    student_loan_interest: 0,
    hsa_contributions: 0,
    educator_expenses: 0,
  },
  credits: { children: [], education: [], retirement_savers: false, energy_credits: [] },
  dependents: [],
} as unknown as TaxpayerData;

describe("allocateDualStatusIncome", () => {
  it("splits at Oct 1: NR months = 9, resident months = 3", () => {
    const result = allocateDualStatusIncome(mockData);
    expect(result.nr_portion.months).toBe(9);
    expect(result.resident_portion.months).toBe(3);
    expect(result.residency_change_date).toBe("2025-10-01");
  });

  it("allocates W-2 wages: NR = 90000, resident = 30000 with proportional interest", () => {
    const result = allocateDualStatusIncome(mockData);
    // wages: 120000 * 9/12 = 90000 for NR, 30000 for resident
    // interest: 500 * 9/12 = 375 for NR, 125 for resident
    expect(result.nr_portion.us_sourced_income).toBeCloseTo(90000 + 375, 1);
    expect(result.resident_portion.worldwide_income).toBeCloseTo(30000 + 125, 1);
  });

  it("both portions have tax > 0, total_tax = NR tax + resident tax", () => {
    const result = allocateDualStatusIncome(mockData);
    expect(result.nr_portion.tax).toBeGreaterThan(0);
    expect(result.resident_portion.tax).toBeGreaterThan(0);
    expect(result.total_tax).toBeCloseTo(result.nr_portion.tax + result.resident_portion.tax, 5);
  });

  it("total_withheld = 18000, refund_or_owed = 18000 - total_tax", () => {
    const result = allocateDualStatusIncome(mockData);
    expect(result.total_withheld).toBe(18000);
    expect(result.refund_or_owed).toBeCloseTo(18000 - result.total_tax, 5);
  });
});
