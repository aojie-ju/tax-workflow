import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { handleGetFilingStatus } from "./tools/get-filing-status.js";
import { handleListIncomeSources } from "./tools/list-income-sources.js";
import { handleAnalyzeDeductions } from "./tools/analyze-deductions.js";
import { handleCalculateTax } from "./tools/calculate-tax.js";
import { handleGenerateForms } from "./tools/generate-forms.js";
import { handleReviewReturn } from "./tools/review-return.js";
import { handleSubmitEfile } from "./tools/submit-efile.js";
import { handleCheckEfileStatus } from "./tools/check-efile-status.js";
import { handleGetStateSummary } from "./tools/get-state-summary.js";
import { handleCalculateSPT } from "./tools/calculate-spt.js";
import { assertSafeForClaude } from "./sanitize.js";

const server = new McpServer({
  name: "tax-workflow-mcp",
  version: "1.0.0",
});

// Wrap a handler result for the MCP transport, running the PII guardrail first.
// If a handler accidentally returns raw taxpayer data, this throws immediately
// so the leak is visible during development instead of silently echoing to Claude.
function safeText(result: unknown) {
  assertSafeForClaude(result);
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
}

function errorText(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return { content: [{ type: "text" as const, text: `Error: ${message}` }], isError: true };
}

server.tool(
  "get_filing_status",
  "Get taxpayer filing status, dependents count, and state. No sensitive data returned.",
  {},
  async () => {
    try { return safeText(handleGetFilingStatus()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "list_income_sources",
  "List all income sources with totals. No EINs or sensitive identifiers returned.",
  {},
  async () => {
    try { return safeText(handleListIncomeSources()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "analyze_deductions",
  "Compare standard vs itemized deductions and identify applicable credits.",
  {},
  async () => {
    try { return safeText(handleAnalyzeDeductions()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "calculate_tax",
  "Calculate federal tax liability, effective rate, and refund/owed amount.",
  {},
  async () => {
    try { return safeText(handleCalculateTax()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "generate_forms",
  "Generate completed tax forms (1040 + schedules) as PDFs via tax API.",
  {},
  async () => {
    try { return safeText(await handleGenerateForms()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "review_return",
  "Validate return completeness. Returns a checklist of pass/warn/fail items.",
  {},
  async () => {
    try { return safeText(handleReviewReturn()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "submit_efile",
  "Submit return via e-file API. REQUIRES explicit user confirmation before calling. Transmits SSN, DOB, address, and bank account to the configured tax API.",
  {},
  async () => {
    try { return safeText(await handleSubmitEfile()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "get_state_summary",
  "Get overview of state filing requirements: which states need returns, residency status, calculator availability.",
  {},
  async () => {
    try { return safeText(handleGetStateSummary()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "calculate_spt",
  "Run Substantial Presence Test to determine resident vs non-resident alien status for tax purposes.",
  {},
  async () => {
    try { return safeText(handleCalculateSPT()); } catch (err) { return errorText(err); }
  }
);

server.tool(
  "check_efile_status",
  "Check the status of a previously submitted e-file by confirmation ID.",
  { confirmation_id: z.string() },
  async ({ confirmation_id }) => {
    try { return safeText(await handleCheckEfileStatus(confirmation_id)); } catch (err) { return errorText(err); }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("tax-workflow-mcp server running on stdio");
}

main().catch(console.error);
