// tests/capital-gains.test.ts
// Schedule D netting + Qualified Dividends and Capital Gain Tax Worksheet.
import { describe, it, expect } from "vitest";
import { computeCapitalGains, calculateFederalTax } from "../src/tax-calculator.js";
import { taxpayerSchema, TaxpayerData } from "../src/schema.js";
import minimalTaxpayer from "./fixtures/minimal-taxpayer.json";

const baseMinimal = taxpayerSchema.parse(minimalTaxpayer);

/** Build a taxpayer fixture with the given 1099-B entries (and optional qualified div). */
function withBrokerage(
  trades: Array<{ proceeds: number; cost_basis: number; long_term: boolean; description?: string }>,
  opts: { qualifiedDividends?: number; ordinaryDividends?: number } = {},
): TaxpayerData {
  const data: any = JSON.parse(JSON.stringify(baseMinimal));
  data.income["1099_b"] = trades.map((t, i) => ({
    description: t.description ?? `Trade ${i + 1}`,
    proceeds: t.proceeds,
    cost_basis: t.cost_basis,
    long_term: t.long_term,
  }));
  if (opts.ordinaryDividends || opts.qualifiedDividends) {
    data.income["1099_div"] = [{
      payer: "Vanguard",
      ordinary: opts.ordinaryDividends ?? opts.qualifiedDividends ?? 0,
      qualified: opts.qualifiedDividends ?? 0,
    }];
  }
  return taxpayerSchema.parse(data);
}

describe("computeCapitalGains — Schedule D netting", () => {
  it("returns all zeros when no 1099-B entries", () => {
    const cg = computeCapitalGains(baseMinimal);
    expect(cg).toEqual({
      netShortTerm: 0,
      netLongTerm: 0,
      ordinaryAmount: 0,
      preferentialAmount: 0,
      carryforward: 0,
    });
  });

  it("all LT gain → routed to preferential bucket", () => {
    const data = withBrokerage([{ proceeds: 30000, cost_basis: 10000, long_term: true }]);
    const cg = computeCapitalGains(data);
    expect(cg.netLongTerm).toBe(20000);
    expect(cg.netShortTerm).toBe(0);
    expect(cg.ordinaryAmount).toBe(0);
    expect(cg.preferentialAmount).toBe(20000);
  });

  it("all ST gain → routed to ordinary bucket", () => {
    const data = withBrokerage([{ proceeds: 15000, cost_basis: 10000, long_term: false }]);
    const cg = computeCapitalGains(data);
    expect(cg.netShortTerm).toBe(5000);
    expect(cg.netLongTerm).toBe(0);
    expect(cg.ordinaryAmount).toBe(5000);
    expect(cg.preferentialAmount).toBe(0);
  });

  it("ST loss offsets LT gain — surviving net is preferential", () => {
    const data = withBrokerage([
      { proceeds: 30000, cost_basis: 10000, long_term: true },   // +20k LT
      { proceeds: 5000, cost_basis: 13000, long_term: false },   // -8k ST
    ]);
    const cg = computeCapitalGains(data);
    expect(cg.netLongTerm).toBe(20000);
    expect(cg.netShortTerm).toBe(-8000);
    expect(cg.ordinaryAmount).toBe(0);
    expect(cg.preferentialAmount).toBe(12000);
  });

  it("LT loss offsets ST gain — surviving net is ordinary", () => {
    const data = withBrokerage([
      { proceeds: 5000, cost_basis: 20000, long_term: true },    // -15k LT
      { proceeds: 30000, cost_basis: 5000, long_term: false },   // +25k ST
    ]);
    const cg = computeCapitalGains(data);
    expect(cg.ordinaryAmount).toBe(10000);
    expect(cg.preferentialAmount).toBe(0);
  });

  it("net loss capped at -$3,000 with remainder as carryforward", () => {
    const data = withBrokerage([
      { proceeds: 5000, cost_basis: 15000, long_term: true },   // -10k LT
    ]);
    const cg = computeCapitalGains(data);
    expect(cg.ordinaryAmount).toBe(-3000);
    expect(cg.preferentialAmount).toBe(0);
    expect(cg.carryforward).toBe(7000);
  });

  it("net loss smaller than $3,000 — fully deductible, no carryforward", () => {
    const data = withBrokerage([
      { proceeds: 5000, cost_basis: 6500, long_term: true },   // -1.5k LT
    ]);
    const cg = computeCapitalGains(data);
    expect(cg.ordinaryAmount).toBe(-1500);
    expect(cg.carryforward).toBe(0);
  });
});

describe("calculateFederalTax — LTCG worksheet", () => {
  it("LT gain entirely in 0% bracket (single, low ordinary income)", () => {
    // Wages 65000, std deduction 15000 → ordinary taxable 50000.
    // LTCG 0% bracket ends at 48350 for single, so:
    //   ordinary 50000 fills past 0% threshold.
    // Add 10k LT cap gain: stacks 50000–60000, all in 15% bracket.
    // LTCG tax = 10000 * 0.15 = 1500.
    // Compare to current "old" behavior: 10000 added to ordinary at 22% bracket = 2200.
    const data = withBrokerage([{ proceeds: 20000, cost_basis: 10000, long_term: true }]);
    const result = calculateFederalTax(data);
    expect(result.net_long_term_gain).toBe(10000);
    expect(result.preferential_income).toBe(10000);
    // Ordinary 50000 tax (single 2025):
    //   10% on 11925 = 1192.5
    //   12% on (48475-11925) = 12% * 36550 = 4386
    //   22% on (50000-48475) = 22% * 1525 = 335.5
    //   = 5914
    // LTCG 15% on 10000 = 1500
    // Total = 7414
    expect(result.bracket_tax).toBeCloseTo(7414, 1);
  });

  it("LT gain entirely in 0% bracket (low-income retiree)", () => {
    // Build a low-income taxpayer with only LT cap gain.
    const data: any = JSON.parse(JSON.stringify(baseMinimal));
    data.income.w2 = []; // no wages
    data.income["1099_b"] = [{
      description: "AAPL LT",
      proceeds: 30000,
      cost_basis: 10000,
      long_term: true,
    }];
    const parsed = taxpayerSchema.parse(data);
    const result = calculateFederalTax(parsed);
    // AGI = 20000 (just the LT gain)
    // Taxable income = max(20000 - 15000, 0) = 5000
    // Preferential = 20000, capped at taxable income 5000 → 5000
    // Ordinary portion = 0, LTCG portion = 5000, all in 0% band (under 48350)
    // Total tax = 0
    expect(result.agi).toBe(20000);
    expect(result.taxable_income).toBe(5000);
    expect(result.bracket_tax).toBe(0);
  });

  it("ST gain taxed at ordinary rates (no LTCG benefit)", () => {
    // Wages 65000, +10k ST gain → taxable income = 60000.
    // All ordinary brackets.
    const data = withBrokerage([{ proceeds: 20000, cost_basis: 10000, long_term: false }]);
    const result = calculateFederalTax(data);
    expect(result.net_short_term_gain).toBe(10000);
    expect(result.preferential_income).toBe(0);
    // Taxable income = 65000 + 10000 - 15000 = 60000
    // Ordinary tax on 60000:
    //   10% on 11925 = 1192.5
    //   12% on 36550 = 4386
    //   22% on (60000-48475) = 22% * 11525 = 2535.5
    //   = 8114
    expect(result.bracket_tax).toBeCloseTo(8114, 1);
  });

  it("qualified dividends taxed at LTCG rate alongside ordinary div in AGI", () => {
    // Wages 65000 + qualified div 5000 (also counted in ordinary box 1a)
    // Taxable income = 65000 + 5000 - 15000 = 55000
    // Preferential = 5000 (qualified div)
    // Ordinary portion = 50000 — same brackets as the LT example above for ordinary tax
    //   Ordinary tax on 50000 = 5914 (same as above)
    // LTCG on 5000 stacked at 50000–55000: all in 15% band (50000 > 48350) → 5000*0.15 = 750
    // Total = 6664
    const data = withBrokerage([], { qualifiedDividends: 5000, ordinaryDividends: 5000 });
    const result = calculateFederalTax(data);
    expect(result.qualified_dividends).toBe(5000);
    expect(result.preferential_income).toBe(5000);
    expect(result.bracket_tax).toBeCloseTo(6664, 1);
  });

  it("net cap loss reduces AGI by up to $3,000 with remainder carryforward", () => {
    // Wages 65000, -10k LT loss.
    // Net loss capped at $3000 → AGI = 65000 - 3000 = 62000.
    // Carryforward = 7000.
    const data = withBrokerage([{ proceeds: 5000, cost_basis: 15000, long_term: true }]);
    const result = calculateFederalTax(data);
    expect(result.agi).toBe(62000);
    expect(result.capital_loss_carryforward).toBe(7000);
  });

  it("regression: old behavior taxed LT gain at ordinary rates — should now differ", () => {
    // 50k single wages + 50k LT gain.
    // Old: 50k + 50k - 15k = 85k taxable, all ordinary brackets → ~14,083
    // New: 35k ordinary taxable + 50k preferential
    //   Ordinary tax on 35k = 1192.5 + 12% * (35000-11925) = 1192.5 + 2769 = 3961.5
    //   LTCG on 50k stacked 35k–85k: 0% band 35k–48350 = 13350 @ 0%
    //                                15% band 48350–85000 = 36650 @ 15% = 5497.5
    //   Total = 3961.5 + 5497.5 = 9459
    const data: any = JSON.parse(JSON.stringify(baseMinimal));
    data.income.w2[0].wages = 50000;
    data.income.w2[0].federal_withheld = 5000;
    data.income["1099_b"] = [{
      description: "AAPL LT",
      proceeds: 60000,
      cost_basis: 10000,
      long_term: true,
    }];
    const parsed = taxpayerSchema.parse(data);
    const result = calculateFederalTax(parsed);
    expect(result.bracket_tax).toBeCloseTo(9459, 1);
    // Sanity: the new total must be LESS than the old (ordinary-only) calc.
    // Old would be ~14083; we should be ~9459 — substantial savings from LTCG treatment.
    expect(result.bracket_tax).toBeLessThan(13000);
  });
});
