import { describe, it, expect, vi } from "vitest";
import { handleListIncomeSources } from "../../src/tools/list-income-sources.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: () => ({
    income: {
      w2: [{ employer: "Acme", employer_ein: "12-3456789", wages: 85000, federal_withheld: 12000, state_withheld: 4500 }],
      "1099_nec": [],
      "1099_int": [{ payer: "Chase", amount: 250 }],
      "1099_div": [{ payer: "Vanguard", ordinary: 500, qualified: 400 }],
      "1099_b": [],
      "1099_r": [],
      ssa_1099: [],
      schedule_e_rental: [],
    },
  }),
}));

describe("handleListIncomeSources", () => {
  it("returns income totals without EINs", () => {
    const result = handleListIncomeSources();
    expect(result.sources).toHaveLength(3);
    expect(result.total_gross_income).toBe(85750);
    const w2Source = result.sources.find((s: any) => s.type === "W-2");
    expect(w2Source.total).toBe(85000);
    expect(JSON.stringify(result)).not.toContain("12-3456789");
  });
});
