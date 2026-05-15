import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult } from "../state-tax/types.js";
import type { NRATaxResult } from "../nra/types.js";
import { FORM_REGISTRY, type FormDefinition } from "./types.js";

/**
 * Determines which tax forms are required for a given taxpayer based on their
 * data, federal calculation result, state results, and NRA result.
 */
export function selectRequiredForms(
  data: TaxpayerData,
  federalResult: TaxResult,
  stateResults: StateTaxResult[],
  nraResult: NRATaxResult | null,
): FormDefinition[] {
  const selected = new Set<string>();

  const include = (id: string) => {
    if (FORM_REGISTRY[id]) selected.add(id);
  };

  // ── 1. Base return form (1040 or 1040-NR) ──────────────────────────────────

  const isDualStatus = data.residency_type === "dual_status";
  const isNRA =
    data.residency_type === "non_resident_alien" && nraResult?.form_type === "1040-NR";

  if (isDualStatus) {
    include("f1040");
    include("f1040nr");
  } else if (isNRA) {
    include("f1040nr");
    // explicitly exclude f1040 — do NOT include
  } else {
    include("f1040");
  }

  // ── 2. Schedule D + Form 8949: capital gains/losses ───────────────────────

  if (data.income["1099_b"].length > 0) {
    include("f1040sd");
    include("f8949");
  }

  // ── 3. Schedule B: interest or dividends > $1,500 ─────────────────────────

  const totalInterest = data.income["1099_int"].reduce((sum, f) => sum + f.amount, 0);
  const totalDividends = data.income["1099_div"].reduce((sum, f) => sum + f.ordinary, 0);

  if (totalInterest > 1500 || totalDividends > 1500) {
    include("f1040sb");
  }

  // ── 4. Schedule C + Schedule SE: self-employment income ───────────────────

  const hasNEC = data.income["1099_nec"].length > 0;
  if (hasNEC) {
    include("f1040sc");
    include("f1040sse");
  }

  // ── 5. Schedule E: rental income ──────────────────────────────────────────

  if (data.income.schedule_e_rental.length > 0) {
    include("f1040se");
  }

  // ── 6. Schedule 1: above-the-line deductions or certain income types ───────

  const hsaContribs = data.deductions.hsa_contributions ?? 0;
  const studentLoanInterest = data.deductions.student_loan_interest ?? 0;
  const educatorExpenses = data.deductions.educator_expenses ?? 0;
  const hasAboveTheLineDeduction =
    hsaContribs > 0 || studentLoanInterest > 0 || educatorExpenses > 0;
  const hasCapitalGainLoss = data.income["1099_b"].length > 0;
  const hasRentalIncome = data.income.schedule_e_rental.length > 0;

  if (hasAboveTheLineDeduction || hasNEC || hasCapitalGainLoss || hasRentalIncome) {
    include("f1040s1");
  }

  // ── 7. Schedule A: itemized deductions ────────────────────────────────────

  if (federalResult.itemized_deduction > federalResult.standard_deduction) {
    include("f1040sa");
  }

  // ── 8. Schedule 3: non-refundable credits ─────────────────────────────────

  const hasEducationCredit = data.credits.education.length > 0;
  const hasRetirementSavers = data.credits.retirement_savers === true;
  const hasEnergyCredits = data.credits.energy_credits.length > 0;

  if (hasEducationCredit || hasRetirementSavers || hasEnergyCredits) {
    include("f1040s3");
  }

  // ── 9. Form 8863: education credits ───────────────────────────────────────

  if (hasEducationCredit) {
    include("f8863");
  }

  // ── 10. Form 8812: child tax credit ───────────────────────────────────────

  if (data.credits.children.length > 0) {
    include("f8812");
  }

  // ── 11. Form 8889: HSA ────────────────────────────────────────────────────

  if (hsaContribs > 0) {
    include("f8889");
  }

  // ── 12. Schedule EIC: earned income credit ────────────────────────────────

  if (data.credits.earned_income === true) {
    include("f1040sei");
  }

  // ── 13. Schedule 2: AMT — skip unless explicitly flagged (future use) ─────
  // (not auto-selected)

  // ── 14. Form 8843 ─────────────────────────────────────────────────────────

  if (nraResult && nraResult.forms_required.includes("Form 8843")) {
    include("f8843");
  }

  // ── 15. Form 8833 ─────────────────────────────────────────────────────────

  if (nraResult && nraResult.forms_required.includes("Form 8833")) {
    include("f8833");
  }

  // ── 15b. Form W-7: any ITIN application needed ────────────────────────────

  if (data.itin_applications && data.itin_applications.length > 0) {
    include("fw7");
  }

  // Auto-include W-7 if any dependent has requires_itin: true and no
  // corresponding itin_applications entry — surface as a warning rather than silently filing.
  const depsNeedingItin = (data.dependents ?? []).filter(
    (d) => d.requires_itin === true,
  );
  const depAppsByName = new Set(
    (data.itin_applications ?? [])
      .filter((a) => a.applicant_type === "dependent")
      .map((a) => a.dependent_name),
  );
  const orphanDeps = depsNeedingItin.filter((d) => !depAppsByName.has(d.first_name));
  if (orphanDeps.length > 0) {
    include("fw7");
  }

  // ── 15c. Form 843 + 8316: FICA refund for F-1/J-1 exempt individuals ──────

  if (data.fica_refund) {
    include("f843");
    include("f8316");
  }

  // ── 16. Form 1040-V: payment voucher (tax owed) ───────────────────────────

  if (federalResult.refund_or_owed < 0) {
    include("f1040v");
  }

  // ── 17. State forms ───────────────────────────────────────────────────────

  const stateSet = new Set<string>([
    ...data.states_filed,
    ...data.state_residency.map((r: { state: string }) => r.state),
  ]);

  for (const state of stateSet) {
    if (state === "IL") include("il-1040");
    else if (state === "CA") include("ca-540");
    else if (state === "NY") include("ny-it201");
  }

  // ── 18. Form 4868 and 1040-X: only if explicitly requested (not auto) ─────

  // Build the result in a stable order based on FORM_REGISTRY key order
  return Object.keys(FORM_REGISTRY)
    .filter((id) => selected.has(id))
    .map((id) => FORM_REGISTRY[id]);
}
