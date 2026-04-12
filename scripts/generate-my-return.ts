/**
 * Generate tax return forms for the current taxpayer.
 * Reads from ~/.tax-workflow/taxpayer.json + taxpayer-private.json
 * Outputs filled PDFs to ~/.tax-workflow/returns/YYYY/
 */
import { loadTaxpayerData, getReturnsDir } from "../src/config.js";
import { calculateFederalTax, computeAGI } from "../src/tax-calculator.js";
import { calculateStateTax } from "../src/state-tax/index.js";
import { calculateNRATax } from "../src/nra/index.js";
import { fillFormsLocally } from "../src/form-filler/index.js";
import { generateFilingSummary, generateMailingPacket, generateFilingSummaryPdf } from "../src/filing-summary.js";
import { writeFileSync, chmodSync } from "fs";
import { resolve } from "path";

async function main() {
  console.log("Loading taxpayer data...");
  const data = loadTaxpayerData();
  console.log(`  Name: ${data.first_name} ${data.last_name}`);
  console.log(`  Filing status: ${data.filing_status}`);
  console.log(`  Residency: ${data.residency_type}`);
  console.log(`  Tax year: ${data.tax_year}`);

  console.log("\nCalculating federal tax...");
  const federalResult = calculateFederalTax(data);
  console.log(`  AGI: $${federalResult.agi.toLocaleString()}`);
  console.log(`  Taxable income: $${federalResult.taxable_income.toLocaleString()}`);
  console.log(`  Total tax: $${federalResult.total_tax.toLocaleString()}`);
  console.log(`  Withheld: $${federalResult.total_withheld.toLocaleString()}`);
  console.log(`  Refund/Owed: $${federalResult.refund_or_owed.toLocaleString()}`);

  console.log("\nCalculating state tax...");
  const stateEntries = data.state_residency?.length > 0
    ? data.state_residency.map((r) => r.state)
    : (data.states_filed ?? []);
  const stateResults = stateEntries.map((s) => calculateStateTax(s, data, federalResult));
  for (const sr of stateResults) {
    console.log(`  ${sr.state_name}: tax $${sr.state_tax_after_credits.toLocaleString()}, refund/owed $${sr.state_refund_or_owed.toLocaleString()}`);
  }

  console.log("\nChecking NRA status...");
  const nraResult = calculateNRATax(data, federalResult);
  console.log(`  NRA result: ${nraResult ? nraResult.form_type : "N/A (resident alien)"}`);

  console.log("\nGenerating PDF forms...");
  const fillerResult = await fillFormsLocally(data, federalResult, stateResults, nraResult);

  console.log(`\n  Generated ${fillerResult.forms.length} forms:`);
  for (const form of fillerResult.forms) {
    console.log(`    - ${form.name}: ${form.path}`);
  }

  if (fillerResult.warnings.length > 0) {
    console.log(`\n  Warnings:`);
    for (const w of fillerResult.warnings) {
      console.log(`    ! ${w}`);
    }
  }

  if (fillerResult.mailRequiredForms.length > 0) {
    console.log(`\n  Forms requiring mailing: ${fillerResult.mailRequiredForms.join(", ")}`);
  }

  // Generate filing summary (markdown + PDF)
  const returnsDir = getReturnsDir(data.tax_year);
  const summaryMd = generateFilingSummary(data, federalResult, stateResults, fillerResult.forms, nraResult);

  const mdPath = resolve(returnsDir, "FILING-SUMMARY.md");
  writeFileSync(mdPath, summaryMd);
  chmodSync(mdPath, 0o600);
  console.log(`\n  Filing summary (MD): ${mdPath}`);

  const pdfBytes = await generateFilingSummaryPdf(summaryMd);
  const pdfPath = resolve(returnsDir, "FILING-SUMMARY.pdf");
  writeFileSync(pdfPath, pdfBytes);
  chmodSync(pdfPath, 0o600);
  console.log(`  Filing summary (PDF): ${pdfPath}`);

  const mailingPacketMd = generateMailingPacket(data, fillerResult.forms, fillerResult.mailRequiredForms);
  if (mailingPacketMd) {
    const packetPath = resolve(returnsDir, "MAILING-PACKET.md");
    writeFileSync(packetPath, mailingPacketMd);
    chmodSync(packetPath, 0o600);
    console.log(`  Mailing packet: ${packetPath}`);
  }

  console.log("\nDone! Review your forms at:", returnsDir);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
