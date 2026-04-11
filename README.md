# tax-workflow-mcp

A Claude Code MCP server + skill for end-to-end US personal income tax filing. Guides you through income collection, deduction analysis, tax calculation, form generation, and IRS e-filing — all while keeping your sensitive data (SSN, bank info, raw income) completely local.

## How It Works

Claude orchestrates a 6-phase tax filing workflow by calling tools on this MCP server. The server reads your data from local files and returns **sanitized summaries only** — your SSN, bank account, and employer EINs never enter Claude's context.

```
You <-> Claude Code <-> MCP Server <-> Local Files (~/.tax-workflow/)
                                    \-> Tax API (form gen, e-file)
```

### MCP Tools

| Tool | Description |
|------|-------------|
| `get_filing_status` | Filing status, dependents, state (no SSN) |
| `list_income_sources` | Income totals by type (no EINs) |
| `analyze_deductions` | Standard vs. itemized comparison + credit eligibility |
| `calculate_tax` | Federal tax liability, effective rate, refund/owed |
| `generate_forms` | Generate 1040 + schedules as PDFs via tax API |
| `review_return` | Validate return completeness (pass/warn/fail checklist) |
| `submit_efile` | Submit to IRS via e-file API (requires explicit confirmation) |
| `check_efile_status` | Poll e-file acceptance status |

## Setup

### 1. Clone and build

```bash
git clone git@github.com:PeterGuk540/tax-workflow.git
cd tax-workflow
npm install
npm run build
```

### 2. Create your data directory

```bash
mkdir -p ~/.tax-workflow
cp templates/taxpayer-template.json ~/.tax-workflow/taxpayer.json
cp templates/credentials-template.env ~/.tax-workflow/credentials.env
chmod 600 ~/.tax-workflow/taxpayer.json ~/.tax-workflow/credentials.env
```

### 3. Fill in your data

Edit `~/.tax-workflow/taxpayer.json` with your tax information (SSN, income, deductions, etc.).

Edit `~/.tax-workflow/credentials.env` with your tax API key and base URL.

### 4. Register in Claude Code

Add to `~/.claude/settings.json`:

```json
{
  "mcpServers": {
    "tax-workflow": {
      "command": "node",
      "args": ["/path/to/tax-workflow/dist/index.js"]
    }
  }
}
```

### 5. Install the skill

Copy the skill into your Claude Code skills directory:

```bash
cp -r skills/tax-workflow ~/.claude/skills/skills/tax-workflow
```

Or if you cloned the [skills repo](https://github.com/PeterGuk540/tax-workflow), it may already be in place.

### 6. Verify

Restart Claude Code and ask: *"Check my tax filing status"*

## Workflow Phases

1. **Setup & Profile** — Verify taxpayer data is loaded correctly
2. **Income Collection** — Confirm all income sources and totals
3. **Deduction & Credit Analysis** — Standard vs. itemized recommendation, identify credits
4. **Tax Calculation** — AGI, taxable income, tax liability, refund or amount owed
5. **Form Generation & Review** — Generate PDFs, validate completeness
6. **E-File Submission** — Submit to IRS with explicit confirmation

## Supported Income Types

- W-2 (employment)
- 1099-NEC (freelance/contract)
- 1099-INT (interest)
- 1099-DIV (dividends)
- 1099-B (capital gains)
- 1099-R (retirement distributions)
- SSA-1099 (Social Security)
- Schedule E (rental income)

## Security

- Sensitive data (SSN, bank info, EINs) **never enters Claude's context**
- The MCP server acts as a privacy firewall, returning only sanitized summaries
- All local files secured with `chmod 600` (owner-read only)
- MCP server never logs sensitive data
- E-file submission requires explicit user confirmation

## Tax API Providers

This server is designed to work with any tax preparation SaaS API. Configure your provider in `credentials.env`:

- [Avalara](https://www.avalara.com/) — Tax compliance APIs
- [Drake Software](https://www.drakesoftware.com/) — Professional tax preparation
- [Intuit Tax API](https://developer.intuit.com/) — TurboTax partner integration

## Development

```bash
# Run tests
npm test

# Watch mode
npm run test:watch

# Dev mode (no build step)
npm run dev

# Build
npm run build
```

### Project Structure

```
src/
  index.ts              # MCP server entry point (8 tools registered)
  schema.ts             # Zod schema for taxpayer.json validation
  config.ts             # Loads credentials + taxpayer data, checks permissions
  sanitize.ts           # Strips sensitive fields from responses
  tax-calculator.ts     # Federal tax brackets, AGI, deductions, credits
  api-client.ts         # HTTP client for tax SaaS API with retry
  tools/                # 8 MCP tool handlers
  utils/                # Retry wrapper, workflow status tracker
templates/              # Blank templates for user data
tests/                  # 26 tests across 11 test files
```

## License

MIT
