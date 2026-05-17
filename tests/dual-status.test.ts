// tests/dual-status.test.ts
//
// Pub. 519 canonical dual-status return scenarios. Each case validates that
// src/nra/dual-status.ts (and src/nra/index.ts, src/nra/treaty-benefits.ts)
// either handles the scenario correctly or surfaces an actionable warning
// when full handling isn't implemented yet.
//
// References:
//   - Pub. 519 ch. 6 — Dual-Status Aliens (standard-deduction denial, form mix)
//   - Pub. 519 ch. 1 — §6013(g)/(h) elections for NRA spouses
//   - Pub. 519 ch. 9 — Tax-treaty saving clauses and exceptions

import { describe, it, expect } from "vitest";
import { calculateNRATax } from "../src/nra/index.js";
import { calculateFederalTax } from "../src/tax-calculator.js";
import { taxpayerSchema } from "../src/schema.js";
import arrivalYear from "./fixtures/f1-arrival-year.json" with { type: "json" };
import departureYear from "./fixtures/f1-departure-year.json" with { type: "json" };
import election6013g from "./fixtures/nra-spouse-6013g-election.json" with { type: "json" };
import savingClause from "./fixtures/dual-status-treaty-saving-clause.json" with { type: "json" };

/**
 * Bridges two field names. The plan's draft tests asserted on a `warnings`
 * field; the actual NRATaxResult uses `notes`. This helper reads from both
 * so the test survives either naming convention staying or migrating.
 */
function collectMessages(result: { notes?: string[]; warnings?: string[] } | null): string[] {
  if (!result) return [];
  return [...(result.warnings ?? []), ...(result.notes ?? [])];
}

describe("dual-status — arrival year (F-1 mid-year arrival, Pub. 519 ch. 6)", () => {
  const data = taxpayerSchema.parse(arrivalYear);

  it("parses cleanly and is flagged as dual-status", () => {
    expect(data.residency_type).toBe("dual_status");
    expect(data.residency_change_date).toBe("2025-08-15");
  });

  it("calculateNRATax returns a 1040-dual-status result (not null)", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    expect(nra).not.toBeNull();
    expect(nra!.form_type).toBe("1040-dual-status");
    expect(nra!.dual_status_allocation).toBeDefined();
  });

  it("requires both 1040 and 1040-NR forms", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    expect(nra!.forms_required).toContain("1040");
    expect(nra!.forms_required).toContain("1040-NR");
  });

  it("warns that standard deduction is denied on the NRA portion (Pub. 519 ch. 6)", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    const messages = collectMessages(nra);
    expect(messages.some((m) => /standard deduction/i.test(m))).toBe(true);
  });
});

describe("dual-status — departure year (H-1B mid-year departure, Pub. 519 ch. 6)", () => {
  const data = taxpayerSchema.parse(departureYear);

  it("parses cleanly with residency_change_date set", () => {
    expect(data.residency_type).toBe("dual_status");
    expect(data.residency_change_date).toBe("2025-09-30");
  });

  it("produces a dual-status allocation with both NR and resident portions", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    expect(nra).not.toBeNull();
    expect(nra!.form_type).toBe("1040-dual-status");
    expect(nra!.dual_status_allocation).toBeDefined();
    expect(nra!.dual_status_allocation!.nr_portion.months).toBeGreaterThanOrEqual(0);
    expect(nra!.dual_status_allocation!.resident_portion.months).toBeGreaterThan(0);
  });

  it("requires both 1040 and 1040-NR forms (mirroring arrival year)", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    expect(nra!.forms_required).toContain("1040");
    expect(nra!.forms_required).toContain("1040-NR");
  });

  it("surfaces standard-deduction warning for departure-year filer as well", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    const messages = collectMessages(nra);
    expect(messages.some((m) => /standard deduction/i.test(m))).toBe(true);
  });
});

describe("dual-status — §6013(g) election (NRA spouse joint filing, Pub. 519 ch. 1)", () => {
  const data = taxpayerSchema.parse(election6013g);

  it("accepts MFJ filing status with NRA spouse (federal calc doesn't crash)", () => {
    expect(data.filing_status).toBe("married_filing_jointly");
    const fed = calculateFederalTax(data);
    expect(fed.total_tax).toBeGreaterThanOrEqual(0);
  });

  it("surfaces guidance about the §6013(g) election requirement", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    // The current code may not fully handle §6013(g); at minimum it should
    // emit a warning pointing to the election (statement attached, both
    // spouses sign, etc.). Matching on "6013", "election", or "joint" lets
    // future-richer handling pass without churn.
    const messages = collectMessages(nra);
    const combined = messages.join(" ");
    expect(combined).toMatch(/6013|election|joint/i);
  });
});

describe("dual-status — China Treaty Article 20(c) saving-clause exception (Pub. 519 ch. 9)", () => {
  const data = taxpayerSchema.parse(savingClause);

  it("preserves the treaty article in the parsed taxpayer data", () => {
    expect(data.treaty?.country).toBe("China");
    expect(data.treaty?.article).toBe("20(c)");
  });

  it("produces a dual-status NRA result that mentions the treaty / saving clause", () => {
    const fed = calculateFederalTax(data);
    const nra = calculateNRATax(data, fed);
    expect(nra).not.toBeNull();
    // Article 20(c) survives the US-China saving clause. The output should
    // mention the treaty article, the saving clause, or the underlying
    // treaty benefit so a downstream reviewer knows the exemption still
    // applies even after the filer becomes a resident alien mid-year.
    const messages = collectMessages(nra);
    const combined = messages.join(" ");
    expect(combined).toMatch(/saving clause|article 20|treaty/i);
  });
});
