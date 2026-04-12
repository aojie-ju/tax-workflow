import { describe, it, expect } from "vitest";
import { homedir } from "os";
import { join } from "path";
import { getCachePath, getPdfBuffer, clearCache } from "../../src/form-filler/pdf-manager.js";
import type { FormDefinition } from "../../src/form-filler/types.js";

describe("getCachePath", () => {
  it("returns correct path structure", () => {
    const result = getCachePath("f1040.pdf");
    const expected = join(homedir(), ".tax-workflow", "pdf-cache", "f1040.pdf");
    expect(result).toBe(expected);
  });

  it("returns different paths for different filenames", () => {
    const path1 = getCachePath("f1040.pdf");
    const path2 = getCachePath("f1040nr.pdf");
    expect(path1).not.toBe(path2);
    expect(path2).toContain("f1040nr.pdf");
  });
});

describe("getPdfBuffer", () => {
  it("is a callable function", () => {
    expect(typeof getPdfBuffer).toBe("function");
  });

  it("returns a Promise", () => {
    const fakeForm: FormDefinition = {
      id: "fake-form",
      name: "Fake Form",
      filename: "fake-form.pdf",
      url: "http://localhost:9999/nonexistent.pdf",
      bundledPath: "forms/nonexistent.pdf",
      requiresMailing: false,
    };
    // Should reject (no cache, download fails, no bundled file), but must return a Promise
    const result = getPdfBuffer(fakeForm);
    expect(result).toBeInstanceOf(Promise);
    // Consume the rejection to avoid unhandled rejection warnings
    result.catch(() => {});
  });
});

describe("clearCache", () => {
  it("is a callable function", () => {
    expect(typeof clearCache).toBe("function");
  });

  it("does not throw when cache directory does not exist", () => {
    // Calling clearCache on a potentially absent dir should not throw
    expect(() => clearCache()).not.toThrow();
  });
});
