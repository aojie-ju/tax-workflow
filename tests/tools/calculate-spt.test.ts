import { describe, it, expect, vi } from "vitest";
import { handleCalculateSPT } from "../../src/tools/calculate-spt.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: () => ({
    visa_type: "F-1",
    us_presence_days: { current_year: 200, prior_year_1: 365, prior_year_2: 365 },
    exempt_individual: { type: "student", institution: "MIT", visa_type: "F-1", years_in_us: 3 },
  }),
}));

describe("handleCalculateSPT", () => {
  it("returns SPT result", () => {
    const result = handleCalculateSPT();
    expect(result.recommendation).toBe("non_resident_alien");
    expect(result.is_exempt).toBe(true);
  });
});
