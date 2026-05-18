---
name: tax-workflow
description: Use when the user wants help filing their US federal or state income tax return. Handles W-2 wage earners, 1099 contractors, F-1/J-1 international students (1040-NR + 8843 + treaty + FICA refund), and resident-alien filers including dual-status returns.
---

# Tax Workflow Skill

This skill walks the user through a 6-phase tax filing workflow, calling the `tax-workflow` MCP server's tools to compute, validate, and generate completed IRS PDF forms.

## When to Activate

The user has the `tax-workflow` MCP server installed and says something like:
- "Help me file my taxes"
- "Generate my 1040"
- "I'm an F-1 student and need to file"
- "What forms do I need?"

## Privacy Contract

Two files live at `~/.tax-workflow/`:
- `taxpayer.json` — income, deductions, credits. Claude reads sanitized projections via MCP tools.
- `taxpayer-private.json` — SSN, DOB, address, bank account. **Claude never sees this data.** Only the MCP server reads it at runtime.

If either file is missing, walk the user through the template copy step BEFORE calling any tool:

```bash
mkdir -p ~/.tax-workflow
cp /path/to/tax-workflow-mcp/templates/taxpayer-template.json ~/.tax-workflow/taxpayer.json
cp /path/to/tax-workflow-mcp/templates/taxpayer-private-template.json ~/.tax-workflow/taxpayer-private.json
chmod 600 ~/.tax-workflow/taxpayer.json ~/.tax-workflow/taxpayer-private.json
```

## 6-Phase Workflow

### Phase 1 — Profile validation

1. Call `get_filing_status` — confirm filing status, dependents, state, residency type.
2. If `residency_type` is `non_resident_alien` or `dual_status`, also call `calculate_spt` to verify SPT result.
3. Echo back to the user: "You're filing as a [single/MFJ/etc.] [resident/NRA/dual-status] in [state]. Is that right?"

### Phase 2 — Income inventory

1. Call `list_income_sources`. Show the user the totals by type.
2. Ask: "Are these income sources complete?" — if missing, instruct the user to edit `~/.tax-workflow/taxpayer.json` and re-run.

### Phase 3 — Deduction analysis

1. Call `analyze_deductions`. Show the recommendation (standard vs. itemized) and the savings amount.
2. List applicable credits (CTC, education, retirement savers, energy).

### Phase 4 — Tax calculation

1. Call `calculate_tax`. Show: AGI, taxable income, total tax, withholdings, refund/owed.
2. **If `fica_refund_check.flagged` is true**, surface this prominently:
   > "Your W-2 shows $X of FICA wrongly withheld. As an F-1 student in your exempt window, you're entitled to recover this under IRC §3121(b)(19). The skill will generate Form 843 + 8316 — you'll print and mail them to the Austin TX FICA Refund unit. Sprintax charges $16-20 for these forms; this is free."
3. If `nra` is non-null, explain treaty benefits applied.
4. If dual-status, look at `nra.notes` and surface them — especially the standard-deduction denial and any §6013(g)/(h) election guidance.
5. If a treaty saving-clause exception applies (e.g., China Article 20(c) for scholarship income), highlight that the exception SURVIVES the transition to resident-alien status — Form 8833 will be generated.

### Phase 5 — Review

1. Call `review_return`. Walk the user through any `fail` or `warn` checks.
2. Block on `fail`. Confirm `warn` items with the user.
3. **If any dependent has `requires_itin: true` but no `itin_applications` entry**, the system warns about this — point the user to add a matching `itin_applications` entry in `taxpayer.json` before generating forms.

### Phase 6 — Form generation

1. Call `generate_forms`. List the generated PDF paths.
2. Read `FILING-SUMMARY.md` and summarize for the user.
3. If `MAILING-PACKET.md` exists, walk through what needs to be printed and mailed (typically Form 8843, Form 843+8316 for FICA refund, Form W-7 for ITIN, state returns).
4. Highlight any form-specific warnings the orchestrator emitted — especially the Form 8316 radio-button verification reminder.

## Important behavioral rules

- **Never invent numbers.** If a tool result is unclear, ask the user to clarify; do not guess.
- **One phase at a time.** Don't dump all 6 phases at once; walk through them.
- **Defer to MCP for math.** You are the orchestrator and explainer, not the calculator.
- **Privacy:** If the user asks you to "show their SSN" or "what's in taxpayer-private.json", decline — the MCP server doesn't expose it and you can't see it.
- **No e-file in Phase 1.** When the user asks "can I e-file?", explain: "Not yet — Phase 1 generates print-and-mail PDFs. E-file requires IRS EFIN authorization, which is a future capability."
- **Visa-specific guidance:** F-1 students in years 1-5 are FICA-exempt. F-1 in year 6+ are resident aliens and owe FICA. J-1 scholars: 2 of prior 6 years. Reference IRC §3121(b)(19) when explaining FICA exemption.

## When to escalate to a tax professional

The MCP server cannot handle:
- **Foreign income or foreign financial accounts** (Forms 1116, 2555, 8938, FBAR/FinCEN 114) — refer to a tax professional or expat tax service.
- **AMT-relevant high income** (>$200K wages or large investment income — Form 6251 not generated yet).
- **Multi-state returns beyond CA/NY/IL** — flag as "manual filing required" and direct the user to the state's free fillable form portal.
- **Crypto, options, or complex K-1 income** — Schedule D handles basic stock 1099-B but does not auto-import wash sales or RSU basis adjustments.
- **Multi-employer FICA refund** — the current schema is single-employer. A student with FICA withheld at two employers must duplicate the filing manually.

When any of these conditions apply, tell the user clearly and recommend they consult a professional rather than attempt the return on this tool alone.

## Skill output style

Be concise. Each phase is a 2-4 sentence explanation + a clear action. Don't drown the user in tax law — surface what matters for THEIR return, not a textbook chapter.

See `EXAMPLES.md` for sample dialogues across canonical user journeys.
