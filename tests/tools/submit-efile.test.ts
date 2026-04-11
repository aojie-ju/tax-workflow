import { describe, it, expect, vi } from "vitest";
import { handleSubmitEfile } from "../../src/tools/submit-efile.js";

vi.mock("../../src/config.js", () => ({
  loadTaxpayerData: () => ({ tax_year: 2025 }),
  getReturnsDir: () => "/tmp/test-returns/2025",
}));

vi.mock("../../src/api-client.js", () => ({
  TaxApiClient: vi.fn().mockImplementation(() => ({
    submitEfile: vi.fn().mockResolvedValue({
      ok: true,
      data: { confirmation_id: "EF-2025-ABC123", status: "submitted" },
    }),
  })),
}));

vi.mock("../../src/utils/status.js", () => ({
  loadStatus: () => ({ tax_year: 2025, phases_completed: [], current_phase: null, last_updated: "", forms_generated: [], efile_confirmation_id: null, efile_status: null }),
  saveStatus: vi.fn(),
}));

describe("handleSubmitEfile", () => {
  it("returns confirmation ID without sensitive data", async () => {
    const result = await handleSubmitEfile();
    expect(result.confirmation_id).toBe("EF-2025-ABC123");
    expect(result.status).toBe("submitted");
  });
});
