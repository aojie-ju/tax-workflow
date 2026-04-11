import { describe, it, expect, vi } from "vitest";
import { handleCheckEfileStatus } from "../../src/tools/check-efile-status.js";

vi.mock("../../src/api-client.js", () => ({
  TaxApiClient: vi.fn().mockImplementation(() => ({
    checkEfileStatus: vi.fn().mockResolvedValue({
      ok: true,
      data: { status: "accepted", details: "Return accepted by IRS" },
    }),
  })),
}));

describe("handleCheckEfileStatus", () => {
  it("returns e-file status", async () => {
    const result = await handleCheckEfileStatus("EF-2025-ABC123");
    expect(result.status).toBe("accepted");
    expect(result.details).toContain("accepted");
  });
});
