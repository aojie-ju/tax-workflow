import { describe, it, expect } from "vitest";
import { taxpayerSchema } from "../src/schema.js";
import { mapForm843 } from "../src/form-filler/forms/f843.js";
import ficaFixture from "./fixtures/fica-erroneously-withheld.json";

describe("mapForm843", () => {
  const data = taxpayerSchema.parse(ficaFixture);

  it("returns formId 'f843'", () => {
    const mapping = mapForm843(data);
    expect(mapping.formId).toBe("f843");
  });

  it("includes the taxpayer's full name 'Aojie Ju' in some field", () => {
    const mapping = mapForm843(data);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("Aojie") && v.includes("Ju"));
    expect(hit).toBeDefined();
  });

  it("includes the total refund amount 2295 in some field", () => {
    const mapping = mapForm843(data);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("2295"));
    expect(hit).toBeDefined();
  });

  it("includes the tax period (2025) in some field", () => {
    const mapping = mapForm843(data);
    const values = Object.values(mapping.fields).map((v) => String(v));
    const hit = values.find((v) => v.includes("2025"));
    expect(hit).toBeDefined();
  });

  // ── Field-ID-bound assertions ─────────────────────────────────────────────
  // These bind specific values to actual PDF field IDs from
  // scripts/field-names/f843-fields.txt.

  it("binds the taxpayer name to PDF field f1_2[0] (line 1: name of person requesting refund)", () => {
    const mapping = mapForm843(data);
    expect(mapping.fields["topmostSubform[0].Page1[0].f1_2[0]"]).toBe(
      "Aojie Ju",
    );
  });

  it("binds the refund-amount-to-be-refunded to PDF field f1_7[0]", () => {
    const mapping = mapForm843(data);
    // f1_7 is the line 2 "Amount to be refunded" field.
    expect(mapping.fields["topmostSubform[0].Page1[0].f1_7[0]"]).toBe(
      "2295.00",
    );
  });

  it("throws when fica_refund is undefined", () => {
    const dataWithoutFica = taxpayerSchema.parse({
      ...ficaFixture,
      fica_refund: undefined,
    });
    expect(() => mapForm843(dataWithoutFica)).toThrow(/fica_refund/);
  });
});
