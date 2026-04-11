import { describe, it, expect, vi } from "vitest";
import { handleGetStateSummary } from "../../src/tools/get-state-summary.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: vi.fn(() => ({
    state_residency: [{ state: "CA", status: "full_year" }],
    states_filed: ["CA"],
  })),
}));

describe("handleGetStateSummary", () => {
  it("returns state filing requirements", () => {
    const result = handleGetStateSummary();
    expect(result.states).toHaveLength(1);
    expect(result.states[0].state).toBe("CA");
    expect(result.states[0].requires_return).toBe(true);
    expect(result.states[0].calculator_available).toBe(true);
  });

  it("detects no-tax states", async () => {
    const config = await import("../../src/config.js");
    vi.mocked(config.loadTaxpayerData).mockReturnValueOnce({
      state_residency: [{ state: "TX", status: "full_year" }],
      states_filed: ["TX"],
    } as any);
    const result = handleGetStateSummary();
    expect(result.states[0].requires_return).toBe(false);
    expect(result.states[0].note).toContain("no state income tax");
  });
});
