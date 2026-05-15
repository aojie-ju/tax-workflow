import { writeFileSync, chmodSync, mkdirSync, existsSync } from "fs";
import { resolve } from "path";
import { selectRequiredForms } from "./form-selector.js";
import { getPdfBuffer } from "./pdf-manager.js";
import { mapFields } from "./field-mapper.js";
import { fillPdf } from "./filler.js";
import { mapFormW7 } from "./forms/fw7.js";
import { FORM_REGISTRY } from "./types.js";
import { getReturnsDir } from "../config.js";
import type { FormFillerResult } from "./types.js";
import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult } from "../state-tax/types.js";
import type { NRATaxResult } from "../nra/types.js";

/**
 * Resolve the applicant's display name (used for the output filename).
 */
function applicantSlug(
  data: TaxpayerData,
  app: TaxpayerData["itin_applications"][number],
): string {
  let name = "";
  if (app.applicant_type === "primary") name = data.first_name;
  else if (app.applicant_type === "spouse") name = data.spouse_first_name ?? "spouse";
  else name = app.dependent_name ?? "dependent";
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "applicant";
}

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
    // W-7 is multi-instance: one PDF per ITIN-needing applicant.
    if (formDef.id === "fw7") {
      const apps = data.itin_applications ?? [];
      if (apps.length === 0) {
        // form-selector auto-includes fw7 when a dependent has requires_itin:true
        // but the user hasn't filled out a matching itin_applications entry.
        // Surface this as a warning rather than silently producing nothing.
        const orphanDeps = (data.dependents ?? []).filter(
          (d) => d.requires_itin === true,
        );
        if (orphanDeps.length > 0) {
          const names = orphanDeps.map((d) => `'${d.first_name}'`).join(", ");
          const firstName = orphanDeps[0].first_name;
          result.warnings.push(
            `Form W-7 was selected because dependent(s) ${names} have requires_itin: true, ` +
              `but no matching entry was found in itin_applications[]. Add an entry like:\n` +
              `  { applicant_type: "dependent", dependent_name: "${firstName}",\n` +
              `    reason_codes: ["c"], country_of_citizenship: "...", foreign_address: {...} }\n` +
              `Or remove requires_itin from the dependent if no ITIN is needed.`,
          );
        }
        continue;
      }
      const fw7Def = FORM_REGISTRY["fw7"];
      try {
        const pdfBuffer = await getPdfBuffer(fw7Def);
        for (const app of apps) {
          try {
            const fieldMapping = mapFormW7(data, app);
            const filledPdf = await fillPdf(pdfBuffer, fieldMapping);
            const slug = applicantSlug(data, app);
            const outputPath = resolve(returnsDir, `fw7-${slug}.pdf`);
            writeFileSync(outputPath, filledPdf);
            chmodSync(outputPath, 0o600);
            result.forms.push({
              name: `${fw7Def.name} (${slug})`,
              path: outputPath,
            });
            if (fw7Def.requiresMailing) {
              result.mailRequiredForms.push(`${fw7Def.name} (${slug})`);
            }
          } catch (err) {
            result.warnings.push(
              `Failed to generate W-7 for ${applicantSlug(data, app)}: ${(err as Error).message}`,
            );
          }
        }
      } catch (err) {
        result.warnings.push(`Failed to load W-7 template: ${(err as Error).message}`);
      }
      continue;
    }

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

      // Form 8316 uses radio groups (A, 1, 3, 5, 7) whose option names vary
      // across IRS PDF revisions. pdf-lib silently no-ops on unknown option
      // names, so the radio selections may not stick — warn the taxpayer to
      // hand-verify before mailing.
      if (formDef.id === "f8316") {
        result.warnings.push(
          "Form 8316: please visually verify the 5 radio buttons (Yes/No questions on " +
            "lines A, 1, 3, 5, 7) in the rendered PDF before mailing. pdf-lib may silently " +
            "skip radio selections if the PDF revision has different option names.",
        );
      }
    } catch (err) {
      result.warnings.push(`Failed to generate ${formDef.name}: ${(err as Error).message}`);
    }
  }

  return result;
}
