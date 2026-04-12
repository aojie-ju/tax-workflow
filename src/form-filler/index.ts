import { writeFileSync, chmodSync, mkdirSync, existsSync } from "fs";
import { resolve } from "path";
import { selectRequiredForms } from "./form-selector.js";
import { getPdfBuffer } from "./pdf-manager.js";
import { mapFields } from "./field-mapper.js";
import { fillPdf } from "./filler.js";
import { getReturnsDir } from "../config.js";
import type { FormFillerResult } from "./types.js";
import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult } from "../state-tax/types.js";
import type { NRATaxResult } from "../nra/types.js";

export async function fillFormsLocally(
  data: TaxpayerData,
  federalResult: TaxResult,
  stateResults: StateTaxResult[],
  nraResult: NRATaxResult | null,
): Promise<FormFillerResult> {
  const returnsDir = getReturnsDir(data.tax_year);
  if (!existsSync(returnsDir)) mkdirSync(returnsDir, { recursive: true });

  const forms = selectRequiredForms(data, federalResult, stateResults, nraResult);
  const result: FormFillerResult = { forms: [], mailRequiredForms: [], warnings: [] };

  for (const formDef of forms) {
    try {
      const pdfBuffer = await getPdfBuffer(formDef);
      const fieldMapping = mapFields(formDef, data, federalResult, stateResults, nraResult);
      const filledPdf = await fillPdf(pdfBuffer, fieldMapping);

      const outputPath = resolve(returnsDir, formDef.filename);
      writeFileSync(outputPath, filledPdf);
      chmodSync(outputPath, 0o600);

      result.forms.push({ name: formDef.name, path: outputPath });
      if (formDef.requiresMailing) {
        result.mailRequiredForms.push(formDef.name);
      }
    } catch (err) {
      result.warnings.push(`Failed to generate ${formDef.name}: ${(err as Error).message}`);
    }
  }

  return result;
}
