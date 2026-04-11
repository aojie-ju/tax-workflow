import { describe, it, expect, vi } from "vitest";
import { handleGetFilingStatus } from "../../src/tools/get-filing-status.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: () => ({
    tax_year: 2025,
    filing_status: "single",
    first_name: "Jane",
    last_name: "Doe",
    ssn: "123-45-6789",
    dependents: [],
    address: { street: "123 Main St", city: "San Francisco", state: "CA", zip: "94105" },
    states_filed: ["CA"],
    residency_type: "non_resident_alien",
  }),
}));

describe("handleGetFilingStatus", () => {
  it("returns filing status without SSN", () => {
    const result = handleGetFilingStatus();
    expect(result.filing_status).toBe("single");
    expect(result.dependents_count).toBe(0);
    expect(result.state).toBe("CA");
    expect(result).not.toHaveProperty("ssn");
    expect(JSON.stringify(result)).not.toContain("123-45-6789");
  });

  it("includes NRA residency fields", () => {
    const result = handleGetFilingStatus();
    expect(result.residency_type).toBe("non_resident_alien");
    expect(result.visa_type).toBeNull();
    expect(result.treaty_country).toBeNull();
  });
});
