import { describe, it, expect, vi, beforeEach } from "vitest";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { taxpayerSchema } from "../src/schema.js";
import { mapFormW7 } from "../src/form-filler/forms/fw7.js";
import nraFixture from "./fixtures/nra-with-itin-dependent.json";

describe("mapFormW7", () => {
  const data = taxpayerSchema.parse(nraFixture);
  const app = data.itin_applications[0];

  it("returns formId 'fw7'", () => {
    const mapping = mapFormW7(data, app);
    expect(mapping.formId).toBe("fw7");
  });

  it("includes the applicant's first name ('Lin') in some field", () => {
    const mapping = mapFormW7(data, app);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("Lin"));
    expect(hit).toBeDefined();
  });

  it("includes the country of citizenship ('China') in some field", () => {
    const mapping = mapFormW7(data, app);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("China"));
    expect(hit).toBeDefined();
  });

  it("sets the reason-code 'c' checkbox to true", () => {
    const mapping = mapFormW7(data, app);
    // Reason c is the third reason-letter checkbox. Locate any checkbox-style
    // field whose value is `true` — we know only reason 'c' was set.
    const trueEntries = Object.entries(mapping.fields).filter(
      ([, v]) => v === true,
    );
    expect(trueEntries.length).toBeGreaterThan(0);
  });

  // ── Tightened field-ID-specific assertions ──────────────────────────────────
  // These bind values to specific PDF field IDs (per scripts/field-names/fw7-fields.txt
  // and the mapper in src/form-filler/forms/fw7.ts). They catch the case where a
  // value lands on the wrong field (e.g. applicant name on f1_42[0] instead of f1_01[0]).

  it("binds applicant first name to PDF field f1_01[0] (line 1a)", () => {
    const mapping = mapFormW7(data, app);
    expect(mapping.fields["topmostSubform[0].Page1[0].f1_01[0]"]).toBe("Lin");
  });

  it("binds country of citizenship to PDF field f1_18[0] (line 6a)", () => {
    const mapping = mapFormW7(data, app);
    expect(mapping.fields["topmostSubform[0].Page1[0].f1_18[0]"]).toBe(
      "China",
    );
  });

  it("binds reason-code 'c' to PDF checkbox c1_2[0]", () => {
    const mapping = mapFormW7(data, app);
    expect(mapping.fields["topmostSubform[0].Page1[0].c1_2[0]"]).toBe(true);
    // And reasons a, b, d–h must NOT be set when only 'c' is selected.
    expect(mapping.fields["topmostSubform[0].Page1[0].c1_1[0]"]).toBe(false);
    expect(mapping.fields["topmostSubform[0].Page1[0].c1_1[1]"]).toBe(false);
    expect(mapping.fields["topmostSubform[0].Page1[0].c1_3[0]"]).toBe(false);
  });

  it("throws when applicant_type='dependent' but dependent_name is not found", () => {
    const badApp = {
      ...app,
      dependent_name: "Nonexistent",
    };
    expect(() => mapFormW7(data, badApp)).toThrow(/Nonexistent/);
  });
});

// ── Orchestrator-level test: orphan requires_itin dependent ──────────────────
// When a dependent has requires_itin: true but no matching itin_applications
// entry, form-selector still includes fw7. The orchestrator must surface a
// warning (rather than silently emitting nothing) per the Phase-1 plan.

// Redirect getReturnsDir to a tmpdir so the orchestrator's PDF writes don't
// touch the user's real ~/.tax-workflow.
const tmpReturnsDir = mkdtempSync(join(tmpdir(), "fw7-orphan-test-"));
vi.mock("../src/config.js", async () => {
  const actual = await vi.importActual<typeof import("../src/config.js")>(
    "../src/config.js",
  );
  return {
    ...actual,
    getReturnsDir: () => tmpReturnsDir,
  };
});

// Avoid network fetches and PDF parsing in the orchestrator-level test by
// short-circuiting getPdfBuffer / fillPdf. We only care about the warning here.
vi.mock("../src/form-filler/pdf-manager.js", () => ({
  getPdfBuffer: vi.fn(async () => Buffer.from("stub")),
  getCachePath: (filename: string) => filename,
  clearCache: () => {},
}));
vi.mock("../src/form-filler/filler.js", () => ({
  fillPdf: vi.fn(async () => new Uint8Array([1, 2, 3])),
}));

describe("fillFormsLocally orphan requires_itin dependent", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("emits a warning naming the orphan dependent when itin_applications is empty", async () => {
    // Reuse the NRA fixture but drop itin_applications entirely so that
    // dependent 'Lin' becomes an orphan (requires_itin: true with no app).
    const { itin_applications: _itin, ...rest } = nraFixture as Record<
      string,
      unknown
    >;
    void _itin;
    const orphanData = taxpayerSchema.parse({
      ...rest,
      itin_applications: [],
    });

    const { fillFormsLocally } = await import("../src/form-filler/index.js");
    const { calculateFederalTax } = await import("../src/tax-calculator.js");

    const federalResult = calculateFederalTax(orphanData);
    const result = await fillFormsLocally(orphanData, federalResult, [], null);

    const warning = result.warnings.find(
      (w) => w.includes("W-7") && w.includes("Lin"),
    );
    expect(warning).toBeDefined();
    expect(warning).toMatch(/requires_itin/);
    expect(warning).toMatch(/itin_applications/);

    // And no W-7 PDF was produced (since there's no app to fill).
    const w7Form = result.forms.find((f) => /W-7/i.test(f.name));
    expect(w7Form).toBeUndefined();
  });
});
