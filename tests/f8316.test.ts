import { describe, it, expect } from "vitest";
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
