import type { TaxpayerData } from "./schema.js";
import type { TaxResult } from "./tax-calculator.js";
import type { StateTaxResult } from "./state-tax/types.js";
import { getIRSAddress } from "./irs-addresses.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

const FILING_STATUS_DISPLAY: Record<string, string> = {
  single: "Single",
  married_filing_jointly: "Married Filing Jointly",
  married_filing_separately: "Married Filing Separately",
  head_of_household: "Head of Household",
  qualifying_surviving_spouse: "Qualifying Surviving Spouse",
};

function fmt(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  return amount < 0 ? `-$${formatted}` : `$${formatted}`;
}

function refundOrOwedLabel(amount: number): string {
  if (amount > 0) return `${fmt(amount)} refund`;
  if (amount < 0) return `${fmt(amount)} owed`;
  return "$0";
}

// ── Main Functions ────────────────────────────────────────────────────────────

/**
 * Generates a comprehensive markdown tax filing summary.
 */
export function generateFilingSummary(
  data: TaxpayerData,
  federalResult: TaxResult,
  stateResults: StateTaxResult[],
  forms: Array<{ name: string; path: string }>,
): string {
  const year = data.tax_year;
  const firstNameLastInitial = `${data.first_name} ${data.last_name.charAt(0)}.`;
  const filingStatus = FILING_STATUS_DISPLAY[data.filing_status] ?? data.filing_status;
  const state = data.address.state;

  // ── Taxpayer section ──────────────────────────────────────────────────────

  const taxpayerSection = [
    `## Taxpayer`,
    `- Name: ${firstNameLastInitial}`,
    `- Filing status: ${filingStatus}`,
    `- State: ${state}`,
  ].join("\n");

  // ── Returns Filed section ─────────────────────────────────────────────────

  const federalSchedules = forms
    .filter((f) => f.name.toLowerCase().startsWith("schedule"))
    .map((f) => f.name);

  const schedulesSuffix =
    federalSchedules.length > 0 ? ` + ${federalSchedules.join(", ")}` : "";

  const returnsLines = [`- Federal Form 1040${schedulesSuffix} ✓`];
  for (const sr of stateResults) {
    if (sr.requires_return) {
      const stateForm = forms.find((f) => f.name.includes(sr.state));
      const formName = stateForm ? stateForm.name : `${sr.state} Return`;
      returnsLines.push(`- ${sr.state_name} ${formName} ✓`);
    }
  }

  const returnsSection = [`## Returns Filed`, ...returnsLines].join("\n");

  // ── Tax Summary table ─────────────────────────────────────────────────────

  // Determine state columns
  const stateNames = stateResults.map((sr) => sr.state_name);
  const hasStates = stateResults.length > 0;

  // Build header
  const stateHeaders = stateNames.map((n) => ` ${n} `).join("|");
  const stateSeps = stateNames.map(() => "---------").join("|");

  const headerRow = `| | Federal |${hasStates ? stateHeaders + "|" : ""} Total |`;
  const sepRow = `|--|---------|${hasStates ? stateSeps + "|" : ""} ------|`;

  function tableRow(
    label: string,
    federal: string,
    stateValues: string[],
    total: string,
  ): string {
    const stateCols = hasStates ? stateValues.map((v) => ` ${v} `).join("|") + "|" : "";
    return `| ${label} | ${federal} |${stateCols} ${total} |`;
  }

  // AGI row (state AGI sum, no meaningful "total")
  const stateAGIs = stateResults.map((sr) => fmt(sr.state_agi));
  const agiRow = tableRow("AGI", fmt(federalResult.agi), stateAGIs, "—");

  // Tax row
  const stateTaxes = stateResults.map((sr) => fmt(sr.state_tax_after_credits));
  const totalTax = federalResult.total_tax + stateResults.reduce((s, sr) => s + sr.state_tax_after_credits, 0);
  const taxRow = tableRow("Tax", fmt(federalResult.total_tax), stateTaxes, fmt(totalTax));

  // Withheld row
  const stateWithheld = stateResults.map((sr) => fmt(sr.state_withheld));
  const totalWithheld = federalResult.total_withheld + stateResults.reduce((s, sr) => s + sr.state_withheld, 0);
  const withheldRow = tableRow("Withheld", fmt(federalResult.total_withheld), stateWithheld, fmt(totalWithheld));

  // Refund/Owed row
  const stateRefunds = stateResults.map((sr) => fmt(sr.state_refund_or_owed));
  const totalRefund = federalResult.refund_or_owed + stateResults.reduce((s, sr) => s + sr.state_refund_or_owed, 0);
  const refundRow = tableRow("Refund/Owed", fmt(federalResult.refund_or_owed), stateRefunds, fmt(totalRefund));

  const taxSummarySection = [
    `## Tax Summary`,
    headerRow,
    sepRow,
    agiRow,
    taxRow,
    withheldRow,
    refundRow,
  ].join("\n");

  // ── Filing Method section ─────────────────────────────────────────────────

  const filingMethodLines = [`- Federal: Ready for e-file`];
  for (const sr of stateResults) {
    if (sr.requires_return) {
      filingMethodLines.push(`- ${sr.state_name}: Ready for e-file`);
    }
  }

  const filingMethodSection = [`## Filing Method`, ...filingMethodLines].join("\n");

  // ── Generated Forms section ───────────────────────────────────────────────

  const formLines = forms.map((f, i) => `${i + 1}. ${f.name} — ${f.path}`);
  const formsSection = [`## Generated Forms`, ...formLines].join("\n");

  // ── Conditional sections ──────────────────────────────────────────────────

  const anyOwed =
    federalResult.refund_or_owed < 0 ||
    stateResults.some((sr) => sr.state_refund_or_owed < 0);

  const anyRefund =
    federalResult.refund_or_owed > 0 ||
    stateResults.some((sr) => sr.state_refund_or_owed > 0);

  const paymentSection = anyOwed
    ? [
        `## Payment Instructions`,
        `- Pay online: irs.gov/payments`,
        `- Payment voucher: Form 1040-V included`,
        `- Deadline: April 15, ${year + 1}`,
      ].join("\n")
    : null;

  const refundSection = anyRefund
    ? [
        `## Refund Timeline`,
        `- E-filed with direct deposit: 14–21 days`,
        `- E-filed with check: 4–6 weeks`,
        `- Mailed return: 6–8 weeks`,
      ].join("\n")
    : null;

  // ── Records to Keep ───────────────────────────────────────────────────────

  const recordsSection = [
    `## Records to Keep`,
    `- Keep all tax documents for at least 3 years (7 years recommended)`,
    `- Store copies of: filed returns, W-2s, 1099s, receipts for deductions`,
  ].join("\n");

  // ── Assemble ──────────────────────────────────────────────────────────────

  const sections = [
    `# Tax Filing Summary — ${year}`,
    taxpayerSection,
    returnsSection,
    taxSummarySection,
    filingMethodSection,
    formsSection,
    paymentSection,
    refundSection,
    recordsSection,
  ].filter(Boolean);

  return sections.join("\n\n");
}

/**
 * Generates a mailing packet markdown string for forms that must be physically mailed.
 * Returns null if no forms require mailing.
 */
export function generateMailingPacket(
  data: TaxpayerData,
  forms: Array<{ name: string; path: string }>,
  mailRequiredForms: string[],
): string | null {
  if (mailRequiredForms.length === 0) return null;

  const year = data.tax_year;
  const stateCode = data.address.state;
  const irsAddress = getIRSAddress(stateCode);

  const enclosedLines = mailRequiredForms.map((name) => `- ${name}`);

  const sections = [
    `# Mailing Packet`,
    [`## Mail To`, irsAddress].join("\n"),
    [`## Enclosed Forms`, ...enclosedLines].join("\n"),
    [
      `## Checklist`,
      `- [ ] Sign all forms where required`,
      `- [ ] Attach copies of all W-2s`,
      `- [ ] Include payment voucher (Form 1040-V) if amount owed`,
      `- [ ] Keep a copy of everything for your records`,
      `- [ ] Mail via certified mail (recommended)`,
    ].join("\n"),
    [`## Deadline`, `April 15, ${year + 1} (singed and postmarked by this date)`].join("\n"),
  ];

  return sections.join("\n\n");
}
