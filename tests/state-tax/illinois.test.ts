// tests/state-tax/illinois.test.ts
import { describe, it, expect } from "vitest";
import { calculateIllinoisTax } from "../../src/state-tax/illinois.js";
import type { TaxpayerData } from "../../src/schema.js";
import type { TaxResult } from "../../src/tax-calculator.js";
import type { StateResidencyInfo } from "../../src/state-tax/types.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeFederalResult(agi: number): TaxResult {
  return {
    agi,
    standard_deduction: 15000,
    itemized_deduction: 0,
    deduction_used: 15000,
    taxable_income: Math.max(agi - 15000, 0),
    bracket_tax: 0,
    credits_applied: 0,
    total_tax: 0,
    total_withheld: 0,
    refund_or_owed: 0,
    effective_rate: 0,
  };
}

function makeTaxpayer(overrides: {
  filing_status?: string;
  wages?: number;
  state_withheld?: number;
  dependents?: number;
}) {
  const {
    filing_status = "single",
    wages = 65000,
    state_withheld = 0,
    dependents = 0,
  } = overrides;

  const dependentList = Array.from({ length: dependents }, (_, i) => ({
    first_name: `Child${i + 1}`,
    last_name: "Doe",
    ssn: `000-00-000${i}`,
    date_of_birth: "2015-06-01",
    relationship: "child",
    months_lived_with_you: 12,
    qualifying_child: true,
  }));

  return {
    tax_year: 2025,
    ssn: "123-45-6789",
    first_name: "John",
    last_name: "Doe",
    date_of_birth: "1985-01-01",
    filing_status,
    address: { street: "1 State St", city: "Chicago", state: "IL", zip: "60601" },
    dependents: dependentList,
    income: {
      w2: [
        {
          employer: "ACME Inc",
          employer_ein: "12-3456789",
          wages,
          federal_withheld: 0,
          state_withheld,
        },
      ],
      "1099_nec": [],
      "1099_int": [],
      "1099_div": [],
      "1099_b": [],
      "1099_r": [],
      ssa_1099: [],
      schedule_e_rental: [],
    },
    deductions: {},
    credits: { children: [], education: [], retirement_savers: false, energy_credits: [] },
    states_filed: ["IL"],
    state_residency: [{ state: "IL", status: "full_year" }],
  } as unknown as TaxpayerData;
}

const fullYearResidency: StateResidencyInfo = { state: "IL", status: "full_year" };

// ── Test 1: Flat 4.95% rate ───────────────────────────────────────────────────

describe("calculateIllinoisTax — flat 4.95% rate", () => {
  it("applies flat 4.95% to taxable income for single filer with $65K AGI", () => {
    const agi = 65000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateIllinoisTax(data, federal, fullYearResidency);
    // Taxable: 65000 - 2625 = 62375; Tax: 62375 * 0.0495 = 3087.5625
    const expected = Math.round(62375 * 0.0495 * 100) / 100;
    expect(result.state_tax).toBe(expected);
  });

  it("notes mention flat rate 4.95%", () => {
    const data = makeTaxpayer({ wages: 65000 });
    const federal = makeFederalResult(65000);
    const result = calculateIllinoisTax(data, federal, fullYearResidency);
    const allNotes = result.notes.join(" ");
    expect(allNotes).toMatch(/4\.95%/);
  });

  it("state is IL and state_name is Illinois", () => {
    const data = makeTaxpayer({ wages: 65000 });
    const federal = makeFederalResult(65000);
    const result = calculateIllinoisTax(data, federal, fullYearResidency);
    expect(result.state).toBe("IL");
    expect(result.state_name).toBe("Illinois");
  });
});

// ── Test 2: Personal exemption ($2,625 single) ────────────────────────────────

describe("calculateIllinoisTax — personal exemption", () => {
  it("taxable_income equals AGI minus $2,625 exemption for single filer", () => {
    const agi = 65000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateIllinoisTax(data, federal, fullYearResidency);
    expect(result.state_taxable_income).toBe(65000 - 2625);
  });
});

// ── Test 3: MFJ doubles exemption ────────────────────────────────────────────

describe("calculateIllinoisTax — MFJ doubles exemption", () => {
  it("MFJ taxable_income equals AGI minus $2,625 * 2", () => {
    const agi = 65000;
    const data = makeTaxpayer({ filing_status: "married_filing_jointly", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateIllinoisTax(data, federal, fullYearResidency);
    expect(result.state_taxable_income).toBe(65000 - 2625 * 2);
  });
});

// ── Test 4: Dependent exemptions ─────────────────────────────────────────────

describe("calculateIllinoisTax — dependent exemptions", () => {
  it("each dependent adds $2,625 to total exemption", () => {
    const agi = 65000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi, dependents: 2 });
    const federal = makeFederalResult(agi);
    const result = calculateIllinoisTax(data, federal, fullYearResidency);
    // single exemption $2625 + 2 dependents * $2625 = $7875 total
    expect(result.state_taxable_income).toBe(65000 - 2625 * 3);
  });

  it("3 dependents reduce taxable income by $2,625 * 4 (1 filer + 3 deps)", () => {
    const agi = 65000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi, dependents: 3 });
    const federal = makeFederalResult(agi);
    const result = calculateIllinoisTax(data, federal, fullYearResidency);
    expect(result.state_taxable_income).toBe(65000 - 2625 * 4);
  });
});

// ── Test 5: Part-year resident uses state_wages ───────────────────────────────

describe("calculateIllinoisTax — part-year resident state_wages", () => {
  it("state_agi uses state_wages for part_year resident instead of federal AGI", () => {
    const data = makeTaxpayer({ filing_status: "single", wages: 65000 });
    const federal = makeFederalResult(65000);
    const partYearResidency: StateResidencyInfo = {
      state: "IL",
      status: "part_year",
      months_resided: 6,
      state_wages: 30000,
    };
    const result = calculateIllinoisTax(data, federal, partYearResidency);
    expect(result.state_agi).toBe(30000);
    expect(result.residency_status).toBe("part_year");
  });

  it("state_agi uses state_wages for non_resident", () => {
    const data = makeTaxpayer({ filing_status: "single", wages: 65000 });
    const federal = makeFederalResult(65000);
    const nonResidentResidency: StateResidencyInfo = {
      state: "IL",
      status: "non_resident",
      state_wages: 20000,
    };
    const result = calculateIllinoisTax(data, federal, nonResidentResidency);
    expect(result.state_agi).toBe(20000);
    expect(result.residency_status).toBe("non_resident");
  });
});
