// tests/nra/index.test.ts
import { describe, it, expect } from "vitest";
import { calculateNRATax } from "../../src/nra/index.js";
import type { TaxpayerData } from "../../src/schema.js";
import type { TaxResult } from "../../src/tax-calculator.js";

const baseFederalResult: TaxResult = {
  agi: 60000,
  standard_deduction: 15000,
  itemized_deduction: 0,
  deduction_used: 15000,
  taxable_income: 45000,
  bracket_tax: 5000,
  credits_applied: 0,
  total_tax: 5000,
  total_withheld: 8000,
  refund_or_owed: 3000,
  effective_rate: 0.0833,
};

describe("calculateNRATax", () => {
  it("returns null for citizen", () => {
    const data = {
      residency_type: "citizen",
      income: { w2: [], "1099_int": [], "1099_div": [], "1099_nec": [], "1099_b": [], "1099_r": [], ssa_1099: [], schedule_e_rental: [] },
    } as unknown as TaxpayerData;
    expect(calculateNRATax(data, baseFederalResult)).toBeNull();
  });

  it("returns null for resident_alien", () => {
    const data = {
      residency_type: "resident_alien",
      income: { w2: [], "1099_int": [], "1099_div": [], "1099_nec": [], "1099_b": [], "1099_r": [], ssa_1099: [], schedule_e_rental: [] },
    } as unknown as TaxpayerData;
    expect(calculateNRATax(data, baseFederalResult)).toBeNull();
  });

  it("calculates 1040-NR for NRA with F-1 visa", () => {
    const data = {
      residency_type: "non_resident_alien",
      visa_type: "F-1",
      income: {
        w2: [{ wages: 60000, federal_withheld: 8000, state_withheld: 0 }],
        "1099_int": [],
        "1099_div": [],
        "1099_nec": [],
        "1099_b": [],
        "1099_r": [],
        ssa_1099: [],
        schedule_e_rental: [],
      },
    } as unknown as TaxpayerData;
    const result = calculateNRATax(data, baseFederalResult);
    expect(result).not.toBeNull();
    expect(result!.form_type).toBe("1040-NR");
    // No standard deduction — taxable_income equals wages
    expect(result!.taxable_income).toBe(60000);
    expect(result!.forms_required).toContain("1040-NR");
    expect(result!.forms_required).toContain("Form 8843");
    expect(result!.mail_required_forms).toContain("Form 8843");
  });

  it("applies treaty: China $5000 exempt, taxable_income = wages - 5000, forms include Form 8833", () => {
    const data = {
      residency_type: "non_resident_alien",
      visa_type: "F-1",
      treaty: { country: "China", article: "Art 20", benefit_type: "student_scholarship", exempt_amount: 5000 },
      income: {
        w2: [{ wages: 60000, federal_withheld: 8000, state_withheld: 0 }],
        "1099_int": [],
        "1099_div": [],
        "1099_nec": [],
        "1099_b": [],
        "1099_r": [],
        ssa_1099: [],
        schedule_e_rental: [],
      },
    } as unknown as TaxpayerData;
    const result = calculateNRATax(data, baseFederalResult);
    expect(result).not.toBeNull();
    expect(result!.treaty_exemption).toBe(5000);
    expect(result!.taxable_income).toBe(55000);
    expect(result!.forms_required).toContain("Form 8833");
  });

  it("handles dual-status: form_type 1040-dual-status, dual_status_allocation defined, forms include 1040 and 1040-NR", () => {
    const data = {
      residency_type: "dual_status",
      residency_change_date: "2025-07-01",
      visa_type: "F-1",
      income: {
        w2: [{ wages: 80000, federal_withheld: 12000, state_withheld: 0 }],
        "1099_int": [],
        "1099_div": [],
        "1099_nec": [],
        "1099_b": [],
        "1099_r": [],
        ssa_1099: [],
        schedule_e_rental: [],
      },
    } as unknown as TaxpayerData;
    const result = calculateNRATax(data, baseFederalResult);
    expect(result).not.toBeNull();
    expect(result!.form_type).toBe("1040-dual-status");
    expect(result!.dual_status_allocation).toBeDefined();
    expect(result!.forms_required).toContain("1040");
    expect(result!.forms_required).toContain("1040-NR");
  });
});
