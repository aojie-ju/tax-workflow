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

const server = new McpServer({
  name: "tax-workflow-mcp",
  version: "1.0.0",
});

// get_filing_status — sync
server.tool(
  "get_filing_status",
  "Get taxpayer filing status, dependents count, and state. No sensitive data returned.",
  {},
  async () => {
    try {
      const result = handleGetFilingStatus();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// list_income_sources — sync
server.tool(
  "list_income_sources",
  "List all income sources with totals. No EINs or sensitive identifiers returned.",
  {},
  async () => {
    try {
      const result = handleListIncomeSources();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// analyze_deductions — sync
server.tool(
  "analyze_deductions",
  "Compare standard vs itemized deductions and identify applicable credits.",
  {},
  async () => {
    try {
      const result = handleAnalyzeDeductions();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// calculate_tax — sync
server.tool(
  "calculate_tax",
  "Calculate federal tax liability, effective rate, and refund/owed amount.",
  {},
  async () => {
    try {
      const result = handleCalculateTax();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// generate_forms — async
server.tool(
  "generate_forms",
  "Generate completed tax forms (1040 + schedules) as PDFs via tax API.",
  {},
  async () => {
    try {
      const result = await handleGenerateForms();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// review_return — sync
server.tool(
  "review_return",
  "Validate return completeness. Returns a checklist of pass/warn/fail items.",
  {},
  async () => {
    try {
      const result = handleReviewReturn();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// submit_efile — async
server.tool(
  "submit_efile",
  "Submit return via e-file API. REQUIRES explicit user confirmation before calling.",
  {},
  async () => {
    try {
      const result = await handleSubmitEfile();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// get_state_summary — sync
server.tool(
  "get_state_summary",
  "Get overview of state filing requirements: which states need returns, residency status, calculator availability.",
  {},
  async () => {
    try {
      const result = handleGetStateSummary();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// calculate_spt — sync
server.tool(
  "calculate_spt",
  "Run Substantial Presence Test to determine resident vs non-resident alien status for tax purposes.",
  {},
  async () => {
    try {
      const result = handleCalculateSPT();
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

// check_efile_status — async, takes confirmation_id
server.tool(
  "check_efile_status",
  "Check the status of a previously submitted e-file by confirmation ID.",
  { confirmation_id: z.string() },
  async ({ confirmation_id }) => {
    try {
      const result = await handleCheckEfileStatus(confirmation_id);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("tax-workflow-mcp server running on stdio");
}

main().catch(console.error);
