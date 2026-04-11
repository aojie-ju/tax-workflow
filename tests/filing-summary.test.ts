import { describe, it, expect } from "vitest";
import { generateFilingSummary, generateMailingPacket } from "../src/filing-summary.js";

const mockData = {
  tax_year: 2025, first_name: "Jane", last_name: "Doe",
  filing_status: "single", address: { state: "CA" },
  state_residency: [{ state: "CA", status: "full_year" }],
} as any;

const mockFederal = {
  agi: 85000, standard_deduction: 15000, itemized_deduction: 5500,
  deduction_used: 15000, taxable_income: 70000, bracket_tax: 10000,
  credits_applied: 0, total_tax: 10000, total_withheld: 12000,
  refund_or_owed: 2000, effective_rate: 0.1176,
};

const mockStates = [{
  state: "CA", state_name: "California", residency_status: "full_year",
  state_agi: 85000, state_taxable_income: 79460, state_tax: 3500,
  state_credits: 0, state_tax_after_credits: 3500, state_withheld: 4500,
  state_refund_or_owed: 1000, effective_state_rate: 0.0412,
  requires_return: true, notes: [],
}];

const mockForms = [
  { name: "1040", path: "/tmp/returns/2025/1040.pdf" },
  { name: "Schedule B", path: "/tmp/returns/2025/schedule-b.pdf" },
  { name: "CA 540", path: "/tmp/returns/2025/ca-540.pdf" },
];

describe("generateFilingSummary", () => {
  it("contains 'Jane D.' but NOT 'Jane Doe'", () => {
    const result = generateFilingSummary(mockData, mockFederal, mockStates, mockForms);
    expect(result).toContain("Jane D.");
    expect(result).not.toContain("Jane Doe");
  });

  it("contains tax summary table with 'Federal' and 'California'", () => {
    const result = generateFilingSummary(mockData, mockFederal, mockStates, mockForms);
    expect(result).toContain("Federal");
    expect(result).toContain("California");
    expect(result).toContain("Tax Summary");
  });

  it("lists all 3 forms", () => {
    const result = generateFilingSummary(mockData, mockFederal, mockStates, mockForms);
    expect(result).toContain("1040");
    expect(result).toContain("Schedule B");
    expect(result).toContain("CA 540");
  });

  it("contains refund timeline when refund_or_owed > 0", () => {
    const result = generateFilingSummary(mockData, mockFederal, mockStates, mockForms);
    expect(result).toContain("Refund Timeline");
    expect(result).toContain("14–21 days");
  });

  it("contains payment instructions when amount owed", () => {
    const owedFederal = { ...mockFederal, refund_or_owed: -1500 };
    const result = generateFilingSummary(mockData, owedFederal, mockStates, mockForms);
    expect(result).toContain("Payment Instructions");
    expect(result).toContain("irs.gov/payments");
  });

  it("contains no SSN patterns (no XXX-XX-XXXX match)", () => {
    const result = generateFilingSummary(mockData, mockFederal, mockStates, mockForms);
    expect(result).not.toMatch(/\d{3}-\d{2}-\d{4}/);
  });

  it("contains 'Records to Keep' and '3 years'", () => {
    const result = generateFilingSummary(mockData, mockFederal, mockStates, mockForms);
    expect(result).toContain("Records to Keep");
    expect(result).toContain("3 years");
  });
});

describe("generateMailingPacket", () => {
  it("returns null when mailRequiredForms is empty", () => {
    const result = generateMailingPacket(mockData, mockForms, []);
    expect(result).toBeNull();
  });

  it("returns content with IRS address when forms require mailing", () => {
    const result = generateMailingPacket(mockData, mockForms, ["1040", "CA 540"]);
    expect(result).not.toBeNull();
    expect(result).toContain("Mailing Packet");
    expect(result).toContain("Fresno");
    expect(result).toContain("1040");
    expect(result).toContain("CA 540");
  });
});
