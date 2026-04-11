// tests/nra/treaty-benefits.test.ts
import { describe, it, expect } from "vitest";
import { getTreatyBenefits, applyTreatyExemption } from "../../src/nra/treaty-benefits.js";

describe("getTreatyBenefits", () => {
  it("China returns benefits with article containing '20'", () => {
    const benefits = getTreatyBenefits("China");
    expect(benefits.length).toBeGreaterThan(0);
    expect(benefits[0].article).toContain("20");
  });

  it("Taiwan returns empty array (no treaty)", () => {
    const benefits = getTreatyBenefits("Taiwan");
    expect(benefits).toEqual([]);
  });

  it("case-insensitive: 'china' works the same as 'China'", () => {
    const upper = getTreatyBenefits("China");
    const lower = getTreatyBenefits("china");
    expect(lower).toEqual(upper);
  });
});

describe("applyTreatyExemption", () => {
  it("income 30000 with exempt_amount 5000 returns 5000", () => {
    expect(applyTreatyExemption(30000, { exempt_amount: 5000 })).toBe(5000);
  });

  it("income 3000 with exempt_amount 5000 returns 3000 (capped at income)", () => {
    expect(applyTreatyExemption(3000, { exempt_amount: 5000 })).toBe(3000);
  });

  it("income 30000 with exempt_amount 0 returns 0", () => {
    expect(applyTreatyExemption(30000, { exempt_amount: 0 })).toBe(0);
  });

  it("full exemption: income 30000 with exempt_amount Infinity returns 30000", () => {
    expect(applyTreatyExemption(30000, { exempt_amount: Infinity })).toBe(30000);
  });
});
