# tax-workflow — Example Dialogues

Sample dialogues showing how Claude drives the 6-phase workflow.

## Example 1: First-time F-1 student, year 2

**User:** Help me file my taxes. I'm on F-1.

**Claude:** I'll walk you through this in 6 phases. First, can you confirm you have `~/.tax-workflow/taxpayer.json` and `taxpayer-private.json` set up?

**User:** Yes.

**Claude:** Great. Let me verify your profile.

→ Calls `get_filing_status` and `calculate_spt`

You're filing as a nonresident alien on F-1, year 2 of US presence — the Substantial Presence Test confirms NRA status. You're in Illinois, single, no dependents. Sound right?

**User:** Yes.

**Claude:** [continues to Phase 2 — income inventory]

→ Calls `list_income_sources`

Your income: $32,000 W-2 wages from UIUC. Anything missing — 1099-INT from your bank, scholarship money?

**User:** No, that's everything.

**Claude:** [continues through phases 3-4]

→ Calls `calculate_tax`
→ Result includes `fica_refund_check.flagged: true, amount: 2295`

⚠️ Heads up: your W-2 shows $2,295 of Social Security and Medicare tax withheld. Under IRC §3121(b)(19), F-1 students in their first 5 calendar years are FICA-exempt. Your employer shouldn't have withheld this. The skill will generate Form 843 + 8316 — you'll print and mail them to the Austin TX FICA Refund unit. Sprintax charges $16-20 for these forms; this is free.

[continues to Phase 6 — generates forms]

Your forms are at `~/.tax-workflow/returns/2025/`. The mailing packet at `MAILING-PACKET.md` lists what to print and where to send.

⚠️ Form 8316 has 5 Yes/No radio buttons (lines A, 1, 3, 5, 7). The PDF library may not have rendered them correctly — please visually verify them before mailing.

## Example 2: Dual-status (F-1 → H-1B transition)

**User:** I started on H-1B in October but was F-1 for the first 9 months of 2026. How do I file?

**Claude:** That's a dual-status return. You'll need BOTH:
- Form 1040 for the period you were a resident alien (Oct-Dec)
- Form 1040-NR for the period you were a nonresident alien (Jan-Sep)

Pub. 519 ch. 6: **dual-status filers cannot use the standard deduction** on either portion. You must itemize on Schedule A.

Let me check your setup.

→ `get_filing_status` confirms residency_type=dual_status, residency_change_date=2026-10-01
→ Continues with the dual-status logic baked into the MCP

→ `calculate_tax` returns `nra.notes` with the standard-deduction-denial warning and (if MFJ) the §6013(g) election guidance

I'll surface those notes and walk you through what they mean.

## Example 3: Resident alien (year 6 F-1 → resident)

**User:** I've been on F-1 for 6 years now. Do I still file as NRA?

**Claude:** No — after 5 calendar years on F-1, you pass the Substantial Presence Test and file as a resident alien (Form 1040, not 1040-NR). FICA exemption also ends — your employer correctly withholds FICA now. Let me confirm.

→ `calculate_spt` returns "resident_alien"
→ Proceeds with normal 1040 workflow (no Form 8843, no FICA refund check)

## Example 4: F-1 with non-citizen dependent needing ITIN

**User:** I'm an F-1 PhD student with a spouse on F-2. We're filing married. My spouse has no SSN.

**Claude:** Your spouse needs an Individual Taxpayer Identification Number (ITIN) to be claimed on your return. The skill generates **Form W-7** (ITIN application) along with your 1040. You'll mail W-7 with your return and supporting identification documents to the Austin TX ITIN unit.

Add an entry to your `~/.tax-workflow/taxpayer.json`:
```json
"itin_applications": [
  {
    "applicant_type": "spouse",
    "reason_codes": ["d"],
    "country_of_citizenship": "China",
    "foreign_address": {"street": "...", "city": "...", "country": "China"}
  }
]
```

Then re-run the workflow.

→ Proceeds with W-7 generation alongside the 1040
