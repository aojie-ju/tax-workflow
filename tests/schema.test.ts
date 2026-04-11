import { describe, it, expect } from "vitest";
import { taxpayerSchema } from "../src/schema.js";
import validTaxpayer from "./fixtures/valid-taxpayer.json";
import minimalTaxpayer from "./fixtures/minimal-taxpayer.json";
import invalidTaxpayer from "./fixtures/invalid-taxpayer.json";

describe("taxpayerSchema", () => {
  it("accepts a fully populated taxpayer", () => {
    const result = taxpayerSchema.safeParse(validTaxpayer);
    expect(result.success).toBe(true);
  });

  it("accepts a minimal W-2-only taxpayer", () => {
    const result = taxpayerSchema.safeParse(minimalTaxpayer);
    expect(result.success).toBe(true);
  });

  it("rejects taxpayer missing required filing_status", () => {
    const result = taxpayerSchema.safeParse(invalidTaxpayer);
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((i) => i.path.join("."));
      expect(paths).toContain("filing_status");
    }
  });

  it("rejects invalid SSN format", () => {
    const bad = { ...validTaxpayer, ssn: "12345" };
    const result = taxpayerSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("warns on negative income values", () => {
    const bad = {
      ...validTaxpayer,
      income: { ...validTaxpayer.income, w2: [{ employer: "Acme", wages: -5000, federal_withheld: 0, state_withheld: 0 }] },
    };
    const result = taxpayerSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("accepts taxpayer with state_residency", () => {
    const withResidency = {
      ...validTaxpayer,
      state_residency: [
        { state: "CA", status: "full_year" },
      ],
    };
    const result = taxpayerSchema.safeParse(withResidency);
    expect(result.success).toBe(true);
  });

  it("accepts taxpayer without state_residency (backward compat)", () => {
    const { state_residency: _omitted, ...withoutResidency } = validTaxpayer as Record<string, unknown>;
    const result = taxpayerSchema.safeParse(withoutResidency);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.state_residency).toEqual([]);
    }
  });

  it("rejects invalid state_residency status", () => {
    const bad = {
      ...validTaxpayer,
      state_residency: [{ state: "CA", status: "invalid_status" }],
    };
    const result = taxpayerSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });
});
