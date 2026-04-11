// tests/state-tax/index.test.ts
import { describe, it, expect } from "vitest";
import { calculateStateTax, getNoTaxStates, getSupportedStates } from "../../src/state-tax/index.js";
import { taxpayerSchema } from "../../src/schema.js";
import type { TaxResult } from "../../src/tax-calculator.js";

// ── Mock data ──────────────────────────────────────────────────────────────────

const mockFederalResult: TaxResult = {
  agi: 80000,
  standard_deduction: 15000,
  itemized_deduction: 5500,
  deduction_used: 15000,
  taxable_income: 65000,
  bracket_tax: 9500,
  credits_applied: 0,
  total_tax: 9500,
  total_withheld: 12000,
  refund_or_owed: 2500,
  effective_rate: 0.1188,
};

// Minimal taxpayer in California with state withheld
const caData = taxpayerSchema.parse({
  tax_year: 2025,
  ssn: "123-45-6789",
  first_name: "Jane",
  last_name: "Doe",
  date_of_birth: "1990-03-15",
  filing_status: "single",
  address: { street: "100 Main St", city: "Los Angeles", state: "CA", zip: "90001" },
  dependents: [],
  income: {
    w2: [
      {
        employer: "CA Corp",
        employer_ein: "12-3456789",
        wages: 80000,
        federal_withheld: 12000,
        state_withheld: 4000,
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
  states_filed: ["CA"],
  state_residency: [{ state: "CA", status: "full_year" }],
});

// Taxpayer in Texas (no income tax)
const txData = taxpayerSchema.parse({
  tax_year: 2025,
  ssn: "987-65-4321",
  first_name: "John",
  last_name: "Smith",
  date_of_birth: "1985-06-20",
  filing_status: "single",
  address: { street: "456 Oak Ave", city: "Austin", state: "TX", zip: "73301" },
  dependents: [],
  income: {
    w2: [
      {
        employer: "TechCo",
        employer_ein: "98-7654321",
        wages: 65000,
        federal_withheld: 9000,
        state_withheld: 0,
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
  states_filed: ["TX"],
  state_residency: [],
});

// Taxpayer in an unsupported state (e.g., Oregon)
const orData = taxpayerSchema.parse({
  tax_year: 2025,
  ssn: "111-22-3333",
  first_name: "Alex",
  last_name: "Oregon",
  date_of_birth: "1992-08-01",
  filing_status: "single",
  address: { street: "789 Pine Rd", city: "Portland", state: "OR", zip: "97201" },
  dependents: [],
  income: {
    w2: [],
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
  states_filed: ["OR"],
  state_residency: [],
});

// ── Registry metadata ──────────────────────────────────────────────────────────

describe("getNoTaxStates", () => {
  it("returns the seven no-income-tax states", () => {
    const states = getNoTaxStates();
    expect(states).toEqual(expect.arrayContaining(["TX", "FL", "AK", "NV", "SD", "WA", "WY"]));
    expect(states).toHaveLength(7);
  });
});

describe("getSupportedStates", () => {
  it("returns CA, NY, IL", () => {
    const states = getSupportedStates();
    expect(states).toEqual(expect.arrayContaining(["CA", "NY", "IL"]));
    expect(states).toHaveLength(3);
  });
});

// ── No-tax state ───────────────────────────────────────────────────────────────

describe("calculateStateTax — no-tax state (TX)", () => {
  it("returns requires_return: false", () => {
    const result = calculateStateTax("TX", txData, mockFederalResult);
    expect(result.requires_return).toBe(false);
  });

  it("returns state_tax of 0", () => {
    const result = calculateStateTax("TX", txData, mockFederalResult);
    expect(result.state_tax).toBe(0);
  });

  it("returns state code and name correctly", () => {
    const result = calculateStateTax("TX", txData, mockFederalResult);
    expect(result.state).toBe("TX");
    expect(result.state_name).toBe("Texas");
  });

  it("includes a note about no income tax", () => {
    const result = calculateStateTax("TX", txData, mockFederalResult);
    expect(result.notes.length).toBeGreaterThan(0);
    expect(result.notes[0]).toMatch(/no state income tax/i);
  });

  it("is case-insensitive for state code input", () => {
    const result = calculateStateTax("tx", txData, mockFederalResult);
    expect(result.requires_return).toBe(false);
  });
});

// ── Unsupported state ──────────────────────────────────────────────────────────

describe("calculateStateTax — unsupported state (OR)", () => {
  it("returns requires_return: true", () => {
    const result = calculateStateTax("OR", orData, mockFederalResult);
    expect(result.requires_return).toBe(true);
  });

  it("returns state_tax of 0", () => {
    const result = calculateStateTax("OR", orData, mockFederalResult);
    expect(result.state_tax).toBe(0);
  });

  it("includes a note mentioning the API / not supported", () => {
    const result = calculateStateTax("OR", orData, mockFederalResult);
    expect(result.notes.length).toBeGreaterThan(0);
    // Should mention API or unsupported
    expect(result.notes[0]).toMatch(/not yet supported|API/i);
  });
});

// ── California — supported calculator ─────────────────────────────────────────

describe("calculateStateTax — California (CA)", () => {
  it("routes to the CA calculator and returns state_tax > 0", () => {
    const result = calculateStateTax("CA", caData, mockFederalResult);
    expect(result.state_tax).toBeGreaterThan(0);
  });

  it("returns state code CA and state_name California", () => {
    const result = calculateStateTax("CA", caData, mockFederalResult);
    expect(result.state).toBe("CA");
    expect(result.state_name).toBe("California");
  });

  it("returns requires_return: true", () => {
    const result = calculateStateTax("CA", caData, mockFederalResult);
    expect(result.requires_return).toBe(true);
  });

  it("state_agi matches federal AGI for full_year resident", () => {
    const result = calculateStateTax("CA", caData, mockFederalResult);
    expect(result.state_agi).toBe(mockFederalResult.agi);
  });

  it("state_withheld matches W-2 state_withheld sum", () => {
    const result = calculateStateTax("CA", caData, mockFederalResult);
    expect(result.state_withheld).toBe(4000);
  });

  it("state_refund_or_owed is withheld minus tax", () => {
    const result = calculateStateTax("CA", caData, mockFederalResult);
    expect(result.state_refund_or_owed).toBe(
      result.state_withheld - result.state_tax_after_credits,
    );
  });

  it("uses residency info from data.state_residency", () => {
    const result = calculateStateTax("CA", caData, mockFederalResult);
    expect(result.residency_status).toBe("full_year");
  });

  it("falls back to full_year residency when state_residency is empty", () => {
    const dataWithoutResidency = taxpayerSchema.parse({
      ...caData,
      state_residency: [],
    });
    const result = calculateStateTax("CA", dataWithoutResidency, mockFederalResult);
    expect(result.residency_status).toBe("full_year");
  });
});

// ── Part-year / non-resident uses state_wages ──────────────────────────────────

describe("calculateStateTax — CA part-year uses state_wages", () => {
  it("uses state_wages for part_year resident instead of federal AGI", () => {
    const partYearData = taxpayerSchema.parse({
      ...caData,
      state_residency: [{ state: "CA", status: "part_year", months_resided: 6, state_wages: 40000 }],
    });
    const result = calculateStateTax("CA", partYearData, mockFederalResult);
    expect(result.state_agi).toBe(40000);
    expect(result.residency_status).toBe("part_year");
  });
});
