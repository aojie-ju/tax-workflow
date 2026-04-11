import { describe, it, expect, vi } from "vitest";
import { handleGenerateForms } from "../../src/tools/generate-forms.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: () => ({
    tax_year: 2025, filing_status: "single",
    income: { w2: [{ wages: 85000 }], "1099_nec": [], "1099_int": [{ amount: 250 }], "1099_div": [{ ordinary: 500 }], "1099_b": [], "1099_r": [], ssa_1099: [], schedule_e_rental: [] },
    deductions: { mortgage_interest: 0, state_local_taxes: 4500, charitable_cash: 1000, charitable_noncash: 0, medical_expenses: 0, student_loan_interest: 2500, hsa_contributions: 3600, educator_expenses: 0 },
    credits: { children: [], education: [], retirement_savers: false, energy_credits: [] },
  }),
  getReturnsDir: () => "/tmp/test-tax-returns/2025",
}));

vi.mock("../../src/api-client.js", () => ({
  TaxApiClient: vi.fn().mockImplementation(() => ({
    generateForms: vi.fn().mockResolvedValue({
      ok: true,
      data: { forms: [{ name: "1040", path: "/tmp/test-tax-returns/2025/1040.pdf" }, { name: "Schedule B", path: "/tmp/test-tax-returns/2025/schedule-b.pdf" }] },
    }),
  })),
}));

describe("handleGenerateForms", () => {
  it("returns list of generated forms without sensitive data", async () => {
    const result = await handleGenerateForms();
    expect(result.forms).toHaveLength(2);
    expect(result.forms[0].name).toBe("1040");
    expect(result.warning_count).toBe(0);
  });
});
