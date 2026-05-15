// tests/sanitize.test.ts
import { describe, it, expect } from "vitest";
import { sanitizeForClaude, assertSafeForClaude } from "../src/sanitize.js";

describe("sanitizeForClaude", () => {
  it("removes SSN from taxpayer data", () => {
    const data = { ssn: "123-45-6789", first_name: "Jane", filing_status: "single" };
    const result = sanitizeForClaude(data);
    expect(result).not.toHaveProperty("ssn");
    expect(result.first_name).toBe("Jane");
  });

  it("removes bank_account from taxpayer data", () => {
    const data = { bank_account: { routing_number: "121000248", account_number: "123456789", account_type: "checking" } };
    const result = sanitizeForClaude(data);
    expect(result).not.toHaveProperty("bank_account");
  });

  it("removes employer_ein from W-2 entries", () => {
    const data = {
      income: {
        w2: [{ employer: "Acme", employer_ein: "12-3456789", wages: 85000 }],
      },
    };
    const result = sanitizeForClaude(data);
    expect(result.income.w2[0]).not.toHaveProperty("employer_ein");
    expect(result.income.w2[0].employer).toBe("Acme");
    expect(result.income.w2[0].wages).toBe(85000);
  });

  it("removes date_of_birth", () => {
    const data = { date_of_birth: "1990-01-15", filing_status: "single" };
    const result = sanitizeForClaude(data);
    expect(result).not.toHaveProperty("date_of_birth");
  });

  it("preserves non-sensitive fields", () => {
    const data = { filing_status: "single", tax_year: 2025, states_filed: ["CA"] };
    const result = sanitizeForClaude(data);
    expect(result).toEqual(data);
  });

  it("removes address, prior_year_agi, phone, email", () => {
    const data = {
      address: { street: "123 Main", city: "SF", state: "CA", zip: "94105" },
      prior_year_agi: 78000,
      phone: "555-1212",
      email: "jane@example.com",
      filing_status: "single",
    };
    const result = sanitizeForClaude(data);
    expect(result).not.toHaveProperty("address");
    expect(result).not.toHaveProperty("prior_year_agi");
    expect(result).not.toHaveProperty("phone");
    expect(result).not.toHaveProperty("email");
    expect(result.filing_status).toBe("single");
  });

  it("removes spouse SSN, DOB, and name", () => {
    const data = {
      spouse_ssn: "987-65-4321",
      spouse_date_of_birth: "1990-05-01",
      spouse_first_name: "Pat",
      spouse_last_name: "Doe",
    };
    const result = sanitizeForClaude(data);
    expect(Object.keys(result)).toHaveLength(0);
  });

  it("removes ssn and date_of_birth from dependents and credits.children", () => {
    const data = {
      dependents: [{ first_name: "Kid", last_name: "Doe", ssn: "111-22-3333", date_of_birth: "2015-01-01", relationship: "child" }],
      credits: {
        children: [{ name: "Kid", ssn: "111-22-3333", date_of_birth: "2015-01-01", qualifying: true }],
        child_care: { qualifying_expenses: 3000, provider_name: "ABC Daycare", provider_ein: "12-3456789" },
      },
    };
    const result = sanitizeForClaude(data) as any;
    expect(result.dependents[0]).not.toHaveProperty("ssn");
    expect(result.dependents[0]).not.toHaveProperty("date_of_birth");
    expect(result.dependents[0].first_name).toBe("Kid");
    expect(result.credits.children[0]).not.toHaveProperty("ssn");
    expect(result.credits.children[0]).not.toHaveProperty("date_of_birth");
    expect(result.credits.children[0].qualifying).toBe(true);
    expect(result.credits.child_care).not.toHaveProperty("provider_ein");
    expect(result.credits.child_care.provider_name).toBe("ABC Daycare");
  });

  it("removes payer_ein from 1099-NEC entries", () => {
    const data = {
      income: {
        "1099_nec": [{ payer: "Acme", payer_ein: "11-2222222", nonemployee_compensation: 5000 }],
      },
    };
    const result = sanitizeForClaude(data) as any;
    expect(result.income["1099_nec"][0]).not.toHaveProperty("payer_ein");
    expect(result.income["1099_nec"][0].payer).toBe("Acme");
  });
});

describe("assertSafeForClaude — PII guardrail", () => {
  it("passes for safe response objects", () => {
    expect(() => assertSafeForClaude({ tax_year: 2025, total_tax: 8000 })).not.toThrow();
    expect(() => assertSafeForClaude({ states: [{ state: "CA", refund: 1200 }] })).not.toThrow();
  });

  it("throws when ssn appears at any depth", () => {
    expect(() => assertSafeForClaude({ ssn: "123-45-6789" })).toThrow(/forbidden key/i);
    expect(() => assertSafeForClaude({ user: { profile: { ssn: "x" } } })).toThrow(/forbidden key.*ssn/i);
  });

  it("throws when bank account fields leak", () => {
    expect(() => assertSafeForClaude({ bank_account: { routing_number: "x", account_number: "y" } })).toThrow();
    expect(() => assertSafeForClaude({ refund: { routing_number: "121000248" } })).toThrow();
  });

  it("throws when EINs leak", () => {
    expect(() => assertSafeForClaude({ employer_ein: "12-3456789" })).toThrow();
    expect(() => assertSafeForClaude({ payer_ein: "12-3456789" })).toThrow();
    expect(() => assertSafeForClaude({ provider_ein: "12-3456789" })).toThrow();
  });

  it("handles arrays and null/undefined", () => {
    expect(() => assertSafeForClaude(null)).not.toThrow();
    expect(() => assertSafeForClaude(undefined)).not.toThrow();
    expect(() => assertSafeForClaude([1, 2, 3])).not.toThrow();
    expect(() => assertSafeForClaude([{ ssn: "x" }])).toThrow();
  });
});
