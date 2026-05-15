import { describe, it, expect, vi } from "vitest";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { taxpayerSchema } from "../src/schema.js";
import { mapForm8316 } from "../src/form-filler/forms/f8316.js";
import ficaFixture from "./fixtures/fica-erroneously-withheld.json";

describe("mapForm8316", () => {
  const data = taxpayerSchema.parse(ficaFixture);

  it("returns formId 'f8316'", () => {
    const mapping = mapForm8316(data);
    expect(mapping.formId).toBe("f8316");
  });

  it("includes the taxpayer's full name 'Aojie Ju' in some field", () => {
    const mapping = mapForm8316(data);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("Aojie") && v.includes("Ju"));
    expect(hit).toBeDefined();
  });

  it("includes the employer name 'Acme Corp' in some field", () => {
    const mapping = mapForm8316(data);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("Acme Corp"));
    expect(hit).toBeDefined();
  });

  it("includes the tax period (2025) in some field", () => {
    const mapping = mapForm8316(data);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("2025"));
    expect(hit).toBeDefined();
  });

  // ── Field-ID-bound assertions ─────────────────────────────────────────────
  // These bind specific values to actual PDF field IDs from
  // scripts/field-names/f8316-fields.txt.

  it("binds the taxpayer name to PDF field FillText01", () => {
    const mapping = mapForm8316(data);
    expect(mapping.fields["FillText01"]).toBe("Aojie Ju");
  });

  it("binds the employer name to PDF field FillText03", () => {
    const mapping = mapForm8316(data);
    expect(mapping.fields["FillText03"]).toBe("Acme Corp");
  });

  it("throws when fica_refund is undefined", () => {
    const dataWithoutFica = taxpayerSchema.parse({
      ...ficaFixture,
      fica_refund: undefined,
    });
    expect(() => mapForm8316(dataWithoutFica)).toThrow(/fica_refund/);
  });
});

// ── Orchestrator-level test: f8316 radio-button warning ─────────────────────
// pdf-lib silently no-ops when radio-group option names don't match the
// PDF revision. The orchestrator must emit a warning telling the taxpayer to
// hand-verify the 5 radio selections (lines A, 1, 3, 5, 7) before mailing.

const tmpReturnsDir = mkdtempSync(join(tmpdir(), "f8316-warn-test-"));
vi.mock("../src/config.js", async () => {
  const actual = await vi.importActual<typeof import("../src/config.js")>(
    "../src/config.js",
  );
  return {
    ...actual,
    getReturnsDir: () => tmpReturnsDir,
  };
});

// Short-circuit PDF fetch + fill — we only care about the warning emission.
vi.mock("../src/form-filler/pdf-manager.js", () => ({
  getPdfBuffer: vi.fn(async () => Buffer.from("stub")),
  getCachePath: (filename: string) => filename,
  clearCache: () => {},
}));
vi.mock("../src/form-filler/filler.js", () => ({
  fillPdf: vi.fn(async () => new Uint8Array([1, 2, 3])),
}));

describe("fillFormsLocally f8316 radio-button warning", () => {
  it("emits a warning telling the taxpayer to visually verify the f8316 radio buttons", async () => {
    const data = taxpayerSchema.parse(ficaFixture);

    const { fillFormsLocally } = await import("../src/form-filler/index.js");
    const { calculateFederalTax } = await import("../src/tax-calculator.js");

    const federalResult = calculateFederalTax(data);
    const result = await fillFormsLocally(data, federalResult, [], null);

    const warning = result.warnings.find((w) => w.includes("Form 8316"));
    expect(warning).toBeDefined();
    expect(warning).toMatch(/radio/i);
    expect(warning).toMatch(/A, 1, 3, 5, 7/);
    expect(warning).toMatch(/visually verify/i);

    // And the f8316 PDF was still produced.
    const f8316Form = result.forms.find((f) => /8316/.test(f.name));
    expect(f8316Form).toBeDefined();
  });
});
