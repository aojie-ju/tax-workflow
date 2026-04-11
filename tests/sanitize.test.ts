// tests/sanitize.test.ts
import { describe, it, expect } from "vitest";
import { sanitizeForClaude } from "../src/sanitize.js";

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
});
