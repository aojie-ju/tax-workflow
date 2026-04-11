// tests/state-tax/new-york.test.ts
import { describe, it, expect } from "vitest";
import { calculateNewYorkTax } from "../../src/state-tax/new-york.js";
import type { TaxResult } from "../../src/tax-calculator.js";
import type { TaxpayerData } from "../../src/schema.js";
import type { StateResidencyInfo } from "../../src/state-tax/types.js";

// ── Helper: build a minimal TaxResult ────────────────────────────────────────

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

// ── Helper: build a minimal TaxpayerData ─────────────────────────────────────

function makeTaxpayer(overrides: {
  filing_status?: string;
  wages?: number;
  state_withheld?: number;
  zip?: string;
}) {
  const {
    filing_status = "single",
    wages = 85000,
    state_withheld = 0,
    zip = "12207",
  } = overrides;

  return {
    tax_year: 2025,
    ssn: "123-45-6789",
    first_name: "Jane",
    last_name: "Doe",
    date_of_birth: "1990-01-01",
    filing_status,
    address: { street: "1 Main St", city: "New York", state: "NY", zip },
    dependents: [],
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
    deductions: {
      mortgage_interest: 0,
      state_local_taxes: 0,
      charitable_cash: 0,
      charitable_noncash: 0,
      medical_expenses: 0,
      student_loan_interest: 0,
      hsa_contributions: 0,
      educator_expenses: 0,
    },
    credits: {
      children: [],
      education: [],
      retirement_savers: false,
      energy_credits: [],
    },
    states_filed: ["NY"],
    state_residency: [{ state: "NY", status: "full_year" as const }],
  } as unknown as TaxpayerData;
}

const fullYearResidency: StateResidencyInfo = { state: "NY", status: "full_year" };

// ── Test 1: Single filer $85K — tax > 0, effective rate > 0 ──────────────────

describe("calculateNewYorkTax — single filer $85K", () => {
  const data = makeTaxpayer({ filing_status: "single", wages: 85000 });
  const federal = makeFederalResult(85000);
  const result = calculateNewYorkTax(data, federal, fullYearResidency);

  it("state_tax is greater than 0", () => {
    expect(result.state_tax).toBeGreaterThan(0);
  });

  it("effective_state_rate is greater than 0", () => {
    expect(result.effective_state_rate).toBeGreaterThan(0);
  });

  it("state is NY and state_name is New York", () => {
    expect(result.state).toBe("NY");
    expect(result.state_name).toBe("New York");
  });
});

// ── Test 2: NY standard deduction applied ────────────────────────────────────

describe("calculateNewYorkTax — standard deduction", () => {
  it("taxable_income equals AGI minus NY standard deduction ($8,000 single)", () => {
    const agi = 85000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateNewYorkTax(data, federal, fullYearResidency);
    expect(result.state_taxable_income).toBe(agi - 8000);
  });
});

// ── Test 3: NYC resident tax for NYC ZIP (10001) ──────────────────────────────

describe("calculateNewYorkTax — NYC resident tax", () => {
  it("notes mention NYC for a NYC ZIP code (10001)", () => {
    const data = makeTaxpayer({ zip: "10001" });
    const federal = makeFederalResult(85000);
    const result = calculateNewYorkTax(data, federal, fullYearResidency);
    const allNotes = result.notes.join(" ");
    expect(allNotes).toMatch(/NYC/i);
  });
});

// ── Test 4: No NYC tax for non-NYC ZIP (Albany 12207) ────────────────────────

describe("calculateNewYorkTax — no NYC tax for non-NYC ZIP", () => {
  it("notes do NOT mention NYC for Albany ZIP (12207)", () => {
    const data = makeTaxpayer({ zip: "12207" });
    const federal = makeFederalResult(85000);
    const result = calculateNewYorkTax(data, federal, fullYearResidency);
    const allNotes = result.notes.join(" ");
    expect(allNotes).not.toMatch(/NYC/i);
  });
});

// ── Test 5: Part-year resident with state_wages ───────────────────────────────

describe("calculateNewYorkTax — part-year resident state_wages", () => {
  it("state_agi uses state_wages instead of federal AGI for part_year resident", () => {
    const data = makeTaxpayer({ wages: 85000 });
    const federal = makeFederalResult(85000);
    const partYearResidency: StateResidencyInfo = {
      state: "NY",
      status: "part_year",
      months_resided: 6,
      state_wages: 40000,
    };
    const result = calculateNewYorkTax(data, federal, partYearResidency);
    expect(result.state_agi).toBe(40000);
    expect(result.residency_status).toBe("part_year");
  });
});
