import { describe, it, expect, vi } from "vitest";
import { handleReviewReturn } from "../../src/tools/review-return.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: () => ({
    tax_year: 2025, filing_status: "single", ssn: "123-45-6789",
    first_name: "Jane", last_name: "Doe", date_of_birth: "1990-01-15",
    address: { street: "123 Main", city: "SF", state: "CA", zip: "94105" },
    dependents: [],
    income: {
      w2: [{ employer: "Acme", wages: 85000, federal_withheld: 12000, state_withheld: 4500 }],
      "1099_nec": [], "1099_int": [], "1099_div": [], "1099_b": [], "1099_r": [], ssa_1099: [], schedule_e_rental: [],
    },
    deductions: { mortgage_interest: 0, state_local_taxes: 4500, charitable_cash: 0, charitable_noncash: 0, medical_expenses: 0, student_loan_interest: 0, hsa_contributions: 0, educator_expenses: 0 },
    credits: { children: [], education: [], retirement_savers: false, energy_credits: [] },
    prior_year_agi: 78000,
    bank_account: { routing_number: "121000248", account_number: "123456789", account_type: "checking" },
    states_filed: ["CA"],
    state_residency: [{ state: "CA", status: "full_year" }],
  }),
}));

describe("handleReviewReturn", () => {
  it("returns a checklist of validation results", () => {
    const result = handleReviewReturn();
    expect(result.checks).toBeDefined();
    expect(Array.isArray(result.checks)).toBe(true);
    expect(result.checks.length).toBeGreaterThan(0);
    expect(JSON.stringify(result)).not.toContain("123-45-6789");
  });

  it("includes state residency check", () => {
    const result = handleReviewReturn();
    const stateCheck = result.checks.find((c: any) => c.name.includes("State"));
    expect(stateCheck).toBeDefined();
    expect(stateCheck!.status).toBe("pass");
  });
});
