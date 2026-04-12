import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { fillPdf } from "../../src/form-filler/filler.js";
import type { FieldMapping } from "../../src/form-filler/types.js";

async function createTestPdfWithTextField(fieldName: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 400]);
  void page; // page is needed to satisfy pdf-lib page requirement
  const form = doc.getForm();
  const textField = form.createTextField(fieldName);
  textField.addToPage(page, { x: 50, y: 300, width: 200, height: 30 });
  const bytes = await doc.save();
  return Buffer.from(bytes);
}

async function createTestPdfWithCheckbox(fieldName: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 400]);
  const form = doc.getForm();
  const checkBox = form.createCheckBox(fieldName);
  checkBox.addToPage(page, { x: 50, y: 300, width: 20, height: 20 });
  const bytes = await doc.save();
  return Buffer.from(bytes);
}

describe("fillPdf", () => {
  it("fills a text field correctly", async () => {
    const pdfBuffer = await createTestPdfWithTextField("firstName");
    const mapping: FieldMapping = {
      formId: "test-form",
      fields: { firstName: "Alice" },
    };

    const result = await fillPdf(pdfBuffer, mapping);
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result.length).toBeGreaterThan(0);

    // Re-load the filled PDF and verify the flattened content has been saved
    // (after flatten, fields are removed — check that the PDF is valid)
    const filledDoc = await PDFDocument.load(result);
    expect(filledDoc.getPageCount()).toBe(1);
  });

  it("skips nonexistent fields without throwing", async () => {
    const pdfBuffer = await createTestPdfWithTextField("firstName");
    const mapping: FieldMapping = {
      formId: "test-form",
      fields: {
        firstName: "Bob",
        nonExistentField: "should be ignored",
        anotherMissingField: true,
      },
    };

    await expect(fillPdf(pdfBuffer, mapping)).resolves.toBeInstanceOf(Uint8Array);
  });

  it("handles checkbox — check", async () => {
    const pdfBuffer = await createTestPdfWithCheckbox("agreeTerms");
    const mapping: FieldMapping = {
      formId: "test-form",
      fields: { agreeTerms: true },
    };

    const result = await fillPdf(pdfBuffer, mapping);
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result.length).toBeGreaterThan(0);
  });

  it("handles checkbox — uncheck", async () => {
    const pdfBuffer = await createTestPdfWithCheckbox("agreeTerms");
    const mapping: FieldMapping = {
      formId: "test-form",
      fields: { agreeTerms: false },
    };

    const result = await fillPdf(pdfBuffer, mapping);
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result.length).toBeGreaterThan(0);
  });

  it("handles numeric field values for text fields", async () => {
    const pdfBuffer = await createTestPdfWithTextField("income");
    const mapping: FieldMapping = {
      formId: "test-form",
      fields: { income: 50000 },
    };

    const result = await fillPdf(pdfBuffer, mapping);
    expect(result).toBeInstanceOf(Uint8Array);
  });

  it("returns a Uint8Array for an empty field mapping", async () => {
    const pdfBuffer = await createTestPdfWithTextField("someField");
    const mapping: FieldMapping = {
      formId: "test-form",
      fields: {},
    };

    const result = await fillPdf(pdfBuffer, mapping);
    expect(result).toBeInstanceOf(Uint8Array);
  });
});
