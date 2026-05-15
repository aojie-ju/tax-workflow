// tests/api-client.test.ts
// Verifies the PII scrubber redacts patterns that external APIs might echo
// back in error responses.
import { describe, it, expect } from "vitest";
import { scrubPII } from "../src/api-client.js";

describe("scrubPII", () => {
  it("redacts SSN-shaped patterns", () => {
    const out = scrubPII("Invalid SSN: 123-45-6789. Try again.");
    expect(out).not.toContain("123-45-6789");
    expect(out).toContain("[REDACTED-SSN]");
  });

  it("redacts EIN-shaped patterns", () => {
    const out = scrubPII("Employer EIN 12-3456789 not recognized");
    expect(out).not.toContain("12-3456789");
    expect(out).toContain("[REDACTED-EIN]");
  });

  it("redacts long numeric runs (routing/account numbers)", () => {
    const out = scrubPII("Routing 121000248 account 9876543210");
    expect(out).not.toContain("121000248");
    expect(out).not.toContain("9876543210");
  });

  it("redacts ISO dates (DOB-shaped)", () => {
    const out = scrubPII("DOB 1990-05-01 doesn't match records");
    expect(out).not.toContain("1990-05-01");
    expect(out).toContain("[REDACTED-DATE]");
  });

  it("preserves text that is not PII-shaped", () => {
    const out = scrubPII("HTTP 500 internal error — please retry");
    expect(out).toBe("HTTP 500 internal error — please retry");
  });
});
