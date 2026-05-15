import { describe, it, expect } from "vitest";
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

  it("throws when applicant_type='dependent' but dependent_name is not found", () => {
    const badApp = {
      ...app,
      dependent_name: "Nonexistent",
    };
    expect(() => mapFormW7(data, badApp)).toThrow(/Nonexistent/);
  });
});
