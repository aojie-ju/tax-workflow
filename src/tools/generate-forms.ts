import { loadTaxpayerData, loadCredentialsOptional, getReturnsDir } from "../config.js";
import { TaxApiClient } from "../api-client.js";
import { mkdirSync, existsSync, writeFileSync } from "fs";
import { resolve } from "path";
import { generateFilingSummary, generateMailingPacket } from "../filing-summary.js";
import { calculateFederalTax } from "../tax-calculator.js";
import { calculateStateTax } from "../state-tax/index.js";
import { calculateNRATax } from "../nra/index.js";
import { requiresForm8843 } from "../nra/form-8843.js";
import { fillFormsLocally } from "../form-filler/index.js";

export async function handleGenerateForms() {
  const data = loadTaxpayerData();
  const returnsDir = getReturnsDir(data.tax_year);
  if (!existsSync(returnsDir)) mkdirSync(returnsDir, { recursive: true });

  const creds = loadCredentialsOptional();
  if (creds && creds.apiKey && creds.apiBaseUrl) {
    // Existing API path
    const client = new TaxApiClient();
    const response = await client.generateForms(data, data.tax_year);

    if (!response.ok || !response.data) {
      return { error: response.error ?? "Form generation failed", forms: [], warning_count: 0 };
    }

    const federalResult = calculateFederalTax(data);
    const stateEntries = data.state_residency?.length > 0
      ? data.state_residency.map((r: any) => r.state)
      : (data.states_filed ?? []);
    const stateResults = stateEntries.map((s: string) => calculateStateTax(s, data, federalResult));

    const summaryMd = generateFilingSummary(data, federalResult, stateResults, response.data.forms);
    writeFileSync(resolve(returnsDir, "FILING-SUMMARY.md"), summaryMd);

    const mailRequiredForms: string[] = [];
    if (requiresForm8843(data.visa_type)) {
      mailRequiredForms.push("Form 8843");
    }
    const mailingPacketMd = generateMailingPacket(data, response.data.forms, mailRequiredForms);
    if (mailingPacketMd) {
      writeFileSync(resolve(returnsDir, "MAILING-PACKET.md"), mailingPacketMd);
    }

    return {
      forms: response.data.forms.map((f) => ({ name: f.name, path: f.path })),
      returns_directory: returnsDir,
      warning_count: 0,
      message: `${response.data.forms.length} forms generated at ${returnsDir}`,
      filing_summary_md: resolve(returnsDir, "FILING-SUMMARY.md"),
      filing_summary_pdf: resolve(returnsDir, "filing-summary.pdf"), // PDF generation deferred
      mailing_packet: mailingPacketMd ? resolve(returnsDir, "MAILING-PACKET.md") : null,
    };
  } else {
    // Local PDF form filler
    const federalResult = calculateFederalTax(data);
    const stateEntries = data.state_residency?.length > 0
      ? data.state_residency.map((r: any) => r.state)
      : (data.states_filed ?? []);
    const stateResults = stateEntries.map((s: string) => calculateStateTax(s, data, federalResult));
    const nraResult = calculateNRATax(data, federalResult);
    const fillerResult = await fillFormsLocally(data, federalResult, stateResults, nraResult);

    // Generate filing summary
    const summaryMd = generateFilingSummary(data, federalResult, stateResults, fillerResult.forms);
    writeFileSync(resolve(returnsDir, "FILING-SUMMARY.md"), summaryMd);

    const mailingPacketMd = generateMailingPacket(data, fillerResult.forms, fillerResult.mailRequiredForms);
    if (mailingPacketMd) {
      writeFileSync(resolve(returnsDir, "MAILING-PACKET.md"), mailingPacketMd);
    }

    return {
      forms: fillerResult.forms,
      returns_directory: returnsDir,
      warning_count: fillerResult.warnings.length,
      warnings: fillerResult.warnings,
      filing_summary_md: resolve(returnsDir, "FILING-SUMMARY.md"),
      mailing_packet: fillerResult.mailRequiredForms.length > 0 ? resolve(returnsDir, "MAILING-PACKET.md") : null,
      message: `${fillerResult.forms.length} forms generated locally at ${returnsDir}`,
    };
  }
}
