// tests/nra/form-8843.test.ts
import { describe, it, expect } from "vitest";
import { requiresForm8843, generateForm8843Data } from "../../src/nra/form-8843.js";

describe("requiresForm8843", () => {
  it("F-1 → true", () => {
    expect(requiresForm8843("F-1")).toBe(true);
  });

  it("J-1 → true", () => {
    expect(requiresForm8843("J-1")).toBe(true);
  });

  it("F-2 → true", () => {
    expect(requiresForm8843("F-2")).toBe(true);
  });

  it("H-1B → false", () => {
    expect(requiresForm8843("H-1B")).toBe(false);
  });

  it("undefined → false", () => {
    expect(requiresForm8843(undefined)).toBe(false);
  });
});

describe("generateForm8843Data", () => {
  it("F-1 student data returns correct fields with requires_mailing = true", () => {
    const data = {
      tax_year: 2024,
      visa_type: "F-1",
      us_presence_days: {
        current_year: 200,
        prior_year_1: 180,
        prior_year_2: 160,
      },
      exempt_individual: {
        type: "student" as const,
        institution: "MIT",
        program_director: "Dr. Smith",
        visa_type: "F-1",
        years_in_us: 2,
      },
    };

    const result = generateForm8843Data(data);

    expect(result.tax_year).toBe(2024);
    expect(result.visa_type).toBe("F-1");
    expect(result.exempt_type).toBe("student");
    expect(result.institution).toBe("MIT");
    expect(result.program_director).toBe("Dr. Smith");
    expect(result.days_present_current_year).toBe(200);
    expect(result.days_present_prior_year_1).toBe(180);
    expect(result.days_present_prior_year_2).toBe(160);
    expect(result.requires_mailing).toBe(true);
  });
});
