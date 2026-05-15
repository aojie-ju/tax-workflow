import { describe, it, expect } from "vitest";
import { detectErroneousFicaWithholding } from "../src/fica-refund.js";
import { taxpayerSchema } from "../src/schema.js";

function buildTaxpayer(overrides: Record<string, unknown>) {
  return taxpayerSchema.parse({
    tax_year: 2025,
    ssn: "123-45-6789",
    first_name: "F",
    last_name: "Student",
    date_of_birth: "2000-01-01",
    filing_status: "single",
    address: { street: "1 Main", city: "Champaign", state: "IL", zip: "61820" },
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
    states_filed: [],
    ...overrides,
  });
}

describe("detectErroneousFicaWithholding", () => {
  it("flags an F-1 student in year 2 with FICA withheld as eligible (total = 2295)", () => {
    const data = buildTaxpayer({
      visa_type: "F-1",
      residency_type: "non_resident_alien",
      exempt_individual: {
        type: "student",
        institution: "UIUC",
        visa_type: "F-1",
        years_in_us: 2,
      },
      income: {
        w2: [
          {
            employer: "Acme Corp",
            employer_ein: "12-3456789",
            wages: 30000,
            federal_withheld: 2400,
            state_withheld: 0,
            social_security_withheld: 1860,
            medicare_withheld: 435,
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
    });
    const detection = detectErroneousFicaWithholding(data);
    expect(detection.eligible).toBe(true);
    expect(detection.total_erroneous_amount).toBe(2295);
    expect(detection.employers).toHaveLength(1);
    expect(detection.employers[0].employer_name).toBe("Acme Corp");
    expect(detection.employers[0].subtotal).toBe(2295);
  });

  it("does NOT flag a US citizen with FICA withheld", () => {
    const data = buildTaxpayer({
      residency_type: "citizen",
      income: {
        w2: [
          {
            employer: "Acme Corp",
            wages: 80000,
            federal_withheld: 9000,
            state_withheld: 0,
            social_security_withheld: 4960,
            medicare_withheld: 1160,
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
    });
    const detection = detectErroneousFicaWithholding(data);
    expect(detection.eligible).toBe(false);
    expect(detection.total_erroneous_amount).toBe(0);
  });

  it("flags an F-1 student in year 4 with FICA withheld as eligible (clearly in-window)", () => {
    const data = buildTaxpayer({
      visa_type: "F-1",
      residency_type: "non_resident_alien",
      exempt_individual: {
        type: "student",
        institution: "UIUC",
        visa_type: "F-1",
        years_in_us: 4,
      },
      income: {
        w2: [
          {
            employer: "Acme Corp",
            wages: 30000,
            federal_withheld: 2400,
            state_withheld: 0,
            social_security_withheld: 1860,
            medicare_withheld: 435,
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
    });
    const detection = detectErroneousFicaWithholding(data);
    expect(detection.eligible).toBe(true);
    expect(detection.total_erroneous_amount).toBe(2295);
  });

  it("flags an F-1 student in year 5 with FICA withheld as eligible (boundary: last exempt year)", () => {
    const data = buildTaxpayer({
      visa_type: "F-1",
      residency_type: "non_resident_alien",
      exempt_individual: {
        type: "student",
        institution: "UIUC",
        visa_type: "F-1",
        years_in_us: 5,
      },
      income: {
        w2: [
          {
            employer: "Acme Corp",
            wages: 30000,
            federal_withheld: 2400,
            state_withheld: 0,
            social_security_withheld: 1860,
            medicare_withheld: 435,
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
    });
    const detection = detectErroneousFicaWithholding(data);
    expect(detection.eligible).toBe(true);
    expect(detection.total_erroneous_amount).toBe(2295);
  });

  it("does NOT flag an F-1 student in year 6 (past the 5-year exempt window)", () => {
    const data = buildTaxpayer({
      visa_type: "F-1",
      residency_type: "non_resident_alien",
      exempt_individual: {
        type: "student",
        institution: "UIUC",
        visa_type: "F-1",
        years_in_us: 6,
      },
      income: {
        w2: [
          {
            employer: "Acme Corp",
            wages: 30000,
            federal_withheld: 2400,
            state_withheld: 0,
            social_security_withheld: 1860,
            medicare_withheld: 435,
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
    });
    const detection = detectErroneousFicaWithholding(data);
    expect(detection.eligible).toBe(false);
    expect(detection.reason).toMatch(/5 calendar years/);
  });

  it("flags a J-1 scholar in year 1 with FICA withheld as eligible", () => {
    const data = buildTaxpayer({
      visa_type: "J-1",
      residency_type: "non_resident_alien",
      exempt_individual: {
        type: "scholar",
        institution: "UIUC",
        visa_type: "J-1",
        years_in_us: 1,
      },
      income: {
        w2: [
          {
            employer: "University Lab",
            employer_ein: "98-7654321",
            wages: 50000,
            federal_withheld: 5000,
            state_withheld: 1000,
            social_security_withheld: 3100,
            medicare_withheld: 725,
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
    });
    const detection = detectErroneousFicaWithholding(data);
    expect(detection.eligible).toBe(true);
    expect(detection.total_erroneous_amount).toBe(3825);
    expect(detection.employers).toHaveLength(1);
  });
});
