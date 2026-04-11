import { describe, it, expect, vi } from "vitest";
import { handleAnalyzeDeductions } from "../../src/tools/analyze-deductions.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: () => ({
    tax_year: 2025,
    filing_status: "single",
    income: {
      w2: [{ wages: 85000, federal_withheld: 12000, state_withheld: 4500 }],
      "1099_nec": [], "1099_int": [{ amount: 250 }], "1099_div": [{ ordinary: 500, qualified: 400 }],
      "1099_b": [], "1099_r": [], ssa_1099: [], schedule_e_rental: [],
    },
    deductions: {
      mortgage_interest: 0, state_local_taxes: 4500,
      charitable_cash: 1000, charitable_noncash: 0,
      medical_expenses: 0, student_loan_interest: 2500,
      hsa_contributions: 3600, educator_expenses: 0,
    },
    credits: { children: [], education: [], retirement_savers: false, energy_credits: [] },
    state_residency: [{ state: "CA", status: "full_year" }],
    states_filed: ["CA"],
  }),
}));

describe("handleAnalyzeDeductions", () => {
  it("recommends standard deduction when itemized is lower", () => {
    const result = handleAnalyzeDeductions();
    expect(result.recommendation).toBe("standard");
    expect(result.standard_deduction).toBeGreaterThan(0);
    expect(result.itemized_total).toBeLessThan(result.standard_deduction);
  });

  it("lists itemized breakdown", () => {
    const result = handleAnalyzeDeductions();
    expect(result.itemized_breakdown).toBeDefined();
    expect(result.itemized_breakdown.state_local_taxes).toBe(4500);
    expect(result.itemized_breakdown.charitable).toBe(1000);
  });

  it("includes state deduction guidance", () => {
    const result = handleAnalyzeDeductions();
    expect(result.state_deductions).toBeDefined();
    expect(result.state_deductions.length).toBe(1);
    expect(result.state_deductions[0].state).toBe("CA");
    expect(result.state_deductions[0].notes.length).toBeGreaterThan(0);
  });
});
