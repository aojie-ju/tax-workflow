import { readFileSync } from "fs";
import { PDFDocument } from "pdf-lib";

async function inspect(pdfPath: string) {
  const bytes = readFileSync(pdfPath);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const fields = form.getFields();
  console.log(`\nPDF: ${pdfPath}`);
  console.log(`Fields found: ${fields.length}\n`);
  for (const field of fields) {
    console.log(`  "${field.getName()}" — ${field.constructor.name}`);
  }
}

const pdfPath = process.argv[2];
if (!pdfPath) { console.error("Usage: npx tsx scripts/inspect-pdf-fields.ts <path>"); process.exit(1); }
inspect(pdfPath).catch(console.error);
