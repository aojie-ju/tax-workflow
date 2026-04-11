// tests/nra/substantial-presence-test.test.ts
import { describe, it, expect } from "vitest";
import { calculateSPT } from "../../src/nra/substantial-presence-test.js";

describe("calculateSPT", () => {
  it("120+120+120 = 180 weighted days does NOT meet SPT", () => {
    const result = calculateSPT({ current_year: 120, prior_year_1: 120, prior_year_2: 120 });
    // 120 + 120/3 + 120/6 = 120 + 40 + 20 = 180
    expect(result.weighted_days).toBe(180);
    expect(result.meets_spt).toBe(false);
    expect(result.recommendation).toBe("non_resident_alien");
    expect(result.is_exempt).toBe(false);
  });

  it("183+0+0 = 183 weighted days meets SPT, recommendation resident_alien", () => {
    const result = calculateSPT({ current_year: 183, prior_year_1: 0, prior_year_2: 0 });
    expect(result.weighted_days).toBe(183);
    expect(result.meets_spt).toBe(true);
    expect(result.current_year_days).toBe(183);
    expect(result.recommendation).toBe("resident_alien");
    expect(result.is_exempt).toBe(false);
  });

  it("20 current year days (below 31 minimum) does NOT meet SPT", () => {
    const result = calculateSPT({ current_year: 20, prior_year_1: 200, prior_year_2: 200 });
    expect(result.meets_spt).toBe(false);
    expect(result.recommendation).toBe("non_resident_alien");
    expect(result.current_year_days).toBe(20);
  });

  it("F-1 visa, 3 years in US → exempt, recommendation non_resident_alien", () => {
    const result = calculateSPT(
      { current_year: 200, prior_year_1: 200, prior_year_2: 200 },
      "F-1",
      3
    );
    expect(result.is_exempt).toBe(true);
    expect(result.exempt_reason).toBeDefined();
    expect(result.meets_spt).toBe(false);
    expect(result.recommendation).toBe("non_resident_alien");
  });

  it("F-1 visa, 6 years → exemption expired, meets SPT", () => {
    const result = calculateSPT(
      { current_year: 200, prior_year_1: 200, prior_year_2: 200 },
      "F-1",
      6
    );
    expect(result.is_exempt).toBe(false);
    expect(result.meets_spt).toBe(true);
    expect(result.recommendation).toBe("resident_alien");
  });

  it("J-1 visa, 1 year → exempt", () => {
    const result = calculateSPT(
      { current_year: 200, prior_year_1: 200, prior_year_2: 200 },
      "J-1",
      1
    );
    expect(result.is_exempt).toBe(true);
    expect(result.exempt_reason).toBeDefined();
    expect(result.meets_spt).toBe(false);
    expect(result.recommendation).toBe("non_resident_alien");
  });

  it("J-1 visa, 3 years → exemption expired, meets SPT", () => {
    const result = calculateSPT(
      { current_year: 200, prior_year_1: 200, prior_year_2: 200 },
      "J-1",
      3
    );
    expect(result.is_exempt).toBe(false);
    expect(result.meets_spt).toBe(true);
    expect(result.recommendation).toBe("resident_alien");
  });
});
