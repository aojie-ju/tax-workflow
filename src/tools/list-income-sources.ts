import { loadTaxpayerData } from "../config.js";

interface IncomeSource {
  type: string;
  count: number;
  total: number;
  details: string[];
}

export function handleListIncomeSources(): {
  sources: IncomeSource[];
  total_gross_income: number;
  source_count: number;
} {
  const data = loadTaxpayerData();
  const income = data.income;
  const sources: IncomeSource[] = [];

  // W-2 wages
  if (income.w2.length > 0) {
    const total = income.w2.reduce((sum, w) => sum + w.wages, 0);
    sources.push({
      type: "W-2",
      count: income.w2.length,
      total,
      details: income.w2.map((w) => `${w.employer}: $${w.wages.toLocaleString()}`),
    });
  }

  // 1099-NEC nonemployee compensation
  if (income["1099_nec"].length > 0) {
    const total = income["1099_nec"].reduce((sum, f) => sum + f.nonemployee_compensation, 0);
    sources.push({
      type: "1099-NEC",
      count: income["1099_nec"].length,
      total,
      details: income["1099_nec"].map((f) => `${f.payer}: $${f.nonemployee_compensation.toLocaleString()}`),
    });
  }

  // 1099-INT interest
  if (income["1099_int"].length > 0) {
    const total = income["1099_int"].reduce((sum, f) => sum + f.amount, 0);
    sources.push({
      type: "1099-INT",
      count: income["1099_int"].length,
      total,
      details: income["1099_int"].map((f) => `${f.payer}: $${f.amount.toLocaleString()}`),
    });
  }

  // 1099-DIV dividends (ordinary)
  if (income["1099_div"].length > 0) {
    const total = income["1099_div"].reduce((sum, f) => sum + f.ordinary, 0);
    sources.push({
      type: "1099-DIV",
      count: income["1099_div"].length,
      total,
      details: income["1099_div"].map((f) => `${f.payer}: $${f.ordinary.toLocaleString()}`),
    });
  }

  // 1099-B capital gains (proceeds - cost_basis)
  if (income["1099_b"].length > 0) {
    const total = income["1099_b"].reduce((sum, f) => sum + (f.proceeds - f.cost_basis), 0);
    sources.push({
      type: "1099-B",
      count: income["1099_b"].length,
      total,
      details: income["1099_b"].map(
        (f) => `${f.description}: $${(f.proceeds - f.cost_basis).toLocaleString()}`
      ),
    });
  }

  // 1099-R retirement distributions
  if (income["1099_r"].length > 0) {
    const total = income["1099_r"].reduce((sum, f) => sum + (f.taxable_amount ?? f.gross_distribution), 0);
    sources.push({
      type: "1099-R",
      count: income["1099_r"].length,
      total,
      details: income["1099_r"].map(
        (f) => `${f.payer}: $${(f.taxable_amount ?? f.gross_distribution).toLocaleString()}`
      ),
    });
  }

  // SSA-1099 social security
  if (income.ssa_1099.length > 0) {
    const total = income.ssa_1099.reduce((sum, f) => sum + f.net_benefits, 0);
    sources.push({
      type: "SSA-1099",
      count: income.ssa_1099.length,
      total,
      details: income.ssa_1099.map((f) => `Social Security: $${f.net_benefits.toLocaleString()}`),
    });
  }

  // Schedule E rental income (rent_received - expenses)
  if (income.schedule_e_rental.length > 0) {
    const total = income.schedule_e_rental.reduce((sum, f) => {
      const expenses =
        (f.advertising ?? 0) +
        (f.auto_travel ?? 0) +
        (f.cleaning_maintenance ?? 0) +
        (f.commissions ?? 0) +
        (f.insurance ?? 0) +
        (f.legal_professional ?? 0) +
        (f.management_fees ?? 0) +
        (f.mortgage_interest ?? 0) +
        (f.other_interest ?? 0) +
        (f.repairs ?? 0) +
        (f.supplies ?? 0) +
        (f.taxes ?? 0) +
        (f.utilities ?? 0) +
        (f.depreciation ?? 0) +
        (f.other_expenses ?? 0);
      return sum + (f.rents_received - expenses);
    }, 0);
    sources.push({
      type: "Schedule E Rental",
      count: income.schedule_e_rental.length,
      total,
      details: income.schedule_e_rental.map(
        (f) => `${f.property_address}: $${f.rents_received.toLocaleString()} gross`
      ),
    });
  }

  const total_gross_income = sources.reduce((sum, s) => sum + s.total, 0);

  return {
    sources,
    total_gross_income,
    source_count: sources.length,
  };
}
