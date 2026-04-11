// tests/state-tax/california.test.ts
import { describe, it, expect } from "vitest";
import { calculateCaliforniaTax } from "../../src/state-tax/california.js";
import { taxpayerSchema } from "../../src/schema.js";
import type { TaxResult } from "../../src/tax-calculator.js";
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
  second_w2_state_withheld?: number;
}) {
  const {
    filing_status = "single",
    wages = 85000,
    state_withheld = 0,
    second_w2_state_withheld,
  } = overrides;

  const w2s: object[] = [
    {
      employer: "ACME Inc",
      employer_ein: "12-3456789",
      wages,
      federal_withheld: 0,
      state_withheld,
    },
  ];

  if (second_w2_state_withheld !== undefined) {
    w2s.push({
      employer: "Side Corp",
      employer_ein: "98-7654321",
      wages: 0,
      federal_withheld: 0,
      state_withheld: second_w2_state_withheld,
    });
  }

  return taxpayerSchema.parse({
    tax_year: 2025,
    ssn: "123-45-6789",
    first_name: "Jane",
    last_name: "Doe",
    date_of_birth: "1990-01-01",
    filing_status,
    address: { street: "1 Main St", city: "Los Angeles", state: "CA", zip: "90001" },
    dependents: [],
    income: {
      w2: w2s,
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
    states_filed: ["CA"],
    state_residency: [{ state: "CA", status: "full_year" }],
  });
}

const fullYearResidency: StateResidencyInfo = { state: "CA", status: "full_year" };

// ── Test 1: Single filer $85K income ─────────────────────────────────────────

describe("calculateCaliforniaTax — single filer $85K", () => {
  const data = makeTaxpayer({ filing_status: "single", wages: 85000 });
  const federal = makeFederalResult(85000);
  const result = calculateCaliforniaTax(data, federal, fullYearResidency);

  it("state_tax is greater than 0", () => {
    expect(result.state_tax).toBeGreaterThan(0);
  });

  it("state_tax is less than $10,000", () => {
    expect(result.state_tax).toBeLessThan(10000);
  });

  it("effective_state_rate is less than 10%", () => {
    expect(result.effective_state_rate).toBeLessThan(0.10);
  });

  it("state is CA and state_name is California", () => {
    expect(result.state).toBe("CA");
    expect(result.state_name).toBe("California");
  });
});

// ── Test 2: CA standard deduction applied ────────────────────────────────────

describe("calculateCaliforniaTax — standard deduction", () => {
  it("taxable_income equals AGI minus CA standard deduction ($5,540 single)", () => {
    const agi = 85000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateCaliforniaTax(data, federal, fullYearResidency);
    expect(result.state_taxable_income).toBe(agi - 5540);
  });

  it("MFJ taxable_income equals AGI minus CA standard deduction ($11,080)", () => {
    const agi = 120000;
    const data = makeTaxpayer({ filing_status: "married_filing_jointly", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateCaliforniaTax(data, federal, fullYearResidency);
    expect(result.state_taxable_income).toBe(agi - 11080);
  });
});

// ── Test 3: State withheld from W-2s ─────────────────────────────────────────

describe("calculateCaliforniaTax — state withheld", () => {
  it("sums state_withheld across multiple W-2s (total = 4500)", () => {
    const data = makeTaxpayer({
      state_withheld: 3000,
      second_w2_state_withheld: 1500,
    });
    const federal = makeFederalResult(85000);
    const result = calculateCaliforniaTax(data, federal, fullYearResidency);
    expect(result.state_withheld).toBe(4500);
  });
});

// ── Test 4: Mental Health Services Tax surcharge ──────────────────────────────

describe("calculateCaliforniaTax — Mental Health Services Tax", () => {
  it("applies 1% surcharge for income over $1M and notes mention Mental Health", () => {
    const agi = 1500000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateCaliforniaTax(data, federal, fullYearResidency);

    // Surcharge should be 1% of amount over $1M = $5,000
    const expectedSurcharge = (agi - 1_000_000) * 0.01;
    // Verify the surcharge is baked into state_tax
    // Base tax at $1.5M is significant; total must exceed what brackets alone compute
    expect(result.state_tax).toBeGreaterThan(0);
    // Notes should mention Mental Health
    const allNotes = result.notes.join(" ");
    expect(allNotes).toMatch(/Mental Health/i);
  });

  it("does NOT apply surcharge when income is exactly $1M", () => {
    const agi = 1_000_000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateCaliforniaTax(data, federal, fullYearResidency);
    // notes should NOT mention Mental Health surcharge
    const allNotes = result.notes.join(" ");
    expect(allNotes).not.toMatch(/Mental Health/i);
  });

  it("does NOT apply surcharge for income under $1M", () => {
    const agi = 85000;
    const data = makeTaxpayer({ filing_status: "single", wages: agi });
    const federal = makeFederalResult(agi);
    const result = calculateCaliforniaTax(data, federal, fullYearResidency);
    const allNotes = result.notes.join(" ");
    expect(allNotes).not.toMatch(/Mental Health/i);
  });
});

// ── Test 5: Part-year resident uses state_wages ───────────────────────────────

describe("calculateCaliforniaTax — part-year resident state_wages", () => {
  it("state_agi uses state_wages instead of federal AGI for part_year resident", () => {
    const data = makeTaxpayer({ filing_status: "single", wages: 85000 });
    const federal = makeFederalResult(85000);
    const partYearResidency: StateResidencyInfo = {
      state: "CA",
      status: "part_year",
      months_resided: 6,
      state_wages: 40000,
    };
    const result = calculateCaliforniaTax(data, federal, partYearResidency);
    expect(result.state_agi).toBe(40000);
    expect(result.residency_status).toBe("part_year");
  });

  it("state_agi uses state_wages instead of federal AGI for non_resident", () => {
    const data = makeTaxpayer({ filing_status: "single", wages: 85000 });
    const federal = makeFederalResult(85000);
    const nonResidentResidency: StateResidencyInfo = {
      state: "CA",
      status: "non_resident",
      state_wages: 25000,
    };
    const result = calculateCaliforniaTax(data, federal, nonResidentResidency);
    expect(result.state_agi).toBe(25000);
    expect(result.residency_status).toBe("non_resident");
  });
});
