import { describe, it, expect, vi } from "vitest";
import { handleCalculateTax } from "../../src/tools/calculate-tax.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: vi.fn(() => ({
    tax_year: 2025, filing_status: "single", ssn: "123-45-6789",
    first_name: "Jane", last_name: "Doe", date_of_birth: "1990-01-15",
    address: { street: "123 Main St", city: "San Francisco", state: "CA", zip: "94105" },
    dependents: [],
    income: {
      w2: [{ employer: "Acme", wages: 85000, federal_withheld: 12000, state_withheld: 4500, social_security_wages: 85000, social_security_withheld: 5270, medicare_wages: 85000, medicare_withheld: 1232.50 }],
      "1099_nec": [], "1099_int": [{ payer: "Chase", amount: 250 }],
      "1099_div": [{ payer: "Vanguard", ordinary: 500, qualified: 400 }],
      "1099_b": [], "1099_r": [], ssa_1099: [], schedule_e_rental: [],
    },
    deductions: { mortgage_interest: 0, state_local_taxes: 4500, charitable_cash: 1000, charitable_noncash: 0, medical_expenses: 0, student_loan_interest: 2500, hsa_contributions: 3600, educator_expenses: 0 },
    credits: { children: [], education: [], retirement_savers: false, energy_credits: [] },
    prior_year_agi: 78000,
    state_residency: [{ state: "CA", status: "full_year" }],
    states_filed: ["CA"],
    residency_type: "citizen",
  })),
}));

describe("handleCalculateTax", () => {
  it("returns tax summary without sensitive data", () => {
    const result = handleCalculateTax();
    expect(result.federal.agi).toBeGreaterThan(0);
    expect(result.federal.total_tax).toBeGreaterThan(0);
    expect(result.federal.effective_rate).toBeGreaterThan(0);
    expect(typeof result.federal.refund_or_owed).toBe("number");
    expect(JSON.stringify(result)).not.toContain("123-45-6789");
  });

  it("returns state results for CA", () => {
    const result = handleCalculateTax();
    expect(result.states).toHaveLength(1);
    expect(result.states[0].state).toBe("CA");
    expect(result.states[0].state_tax).toBeGreaterThan(0);
  });

  it("combined_refund_or_owed equals federal plus state refunds", () => {
    const result = handleCalculateTax();
    const expected = Math.round(
      (result.federal.refund_or_owed + result.states.reduce((s, st) => s + st.state_refund_or_owed, 0)) * 100,
    ) / 100;
    expect(result.combined_refund_or_owed).toBe(expected);
  });

  it("nra is null for citizens", () => {
    const result = handleCalculateTax();
    expect(result.nra).toBeNull();
  });
});
