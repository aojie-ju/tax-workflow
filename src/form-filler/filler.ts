import { PDFDocument, PDFTextField, PDFCheckBox, PDFRadioGroup } from "pdf-lib";
import type { FieldMapping } from "./types.js";

export async function fillPdf(
  pdfBuffer: Buffer | Uint8Array,
  fieldMapping: FieldMapping,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
  const form = doc.getForm();

  for (const [fieldName, value] of Object.entries(fieldMapping.fields)) {
    let field;
    try {
      field = form.getField(fieldName);
    } catch {
      // Field not found — skip silently
      continue;
    }

    try {
      if (field instanceof PDFTextField) {
        field.setText(String(value));
      } else if (field instanceof PDFCheckBox) {
        if (value === true || value === 1 || value === "true" || value === "Yes") {
          field.check();
        } else {
          field.uncheck();
        }
      } else if (field instanceof PDFRadioGroup) {
        field.select(String(value));
      }
      // Other field types are ignored
    } catch {
      // Silently skip fields that can't be filled
    }
  }

  form.flatten();

  return doc.save();
}
