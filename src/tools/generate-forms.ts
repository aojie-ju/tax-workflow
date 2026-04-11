import { loadTaxpayerData, getReturnsDir } from "../config.js";
import { TaxApiClient } from "../api-client.js";
import { mkdirSync, existsSync } from "fs";

export async function handleGenerateForms() {
  const data = loadTaxpayerData();
  const returnsDir = getReturnsDir(data.tax_year);
  if (!existsSync(returnsDir)) mkdirSync(returnsDir, { recursive: true });

  const client = new TaxApiClient();
  const response = await client.generateForms(data, data.tax_year);

  if (!response.ok || !response.data) {
    return { error: response.error ?? "Form generation failed", forms: [], warning_count: 0 };
  }

  return {
    forms: response.data.forms.map((f) => ({ name: f.name, path: f.path })),
    returns_directory: returnsDir,
    warning_count: 0,
    message: `${response.data.forms.length} forms generated at ${returnsDir}`,
  };
}
