import { loadTaxpayerData } from "../config.js";
import { getNoTaxStates, getSupportedStates } from "../state-tax/index.js";

interface StateSummaryEntry {
  state: string;
  residency_status: string;
  requires_return: boolean;
  calculator_available: boolean;
  note: string;
}

export function handleGetStateSummary() {
  const data = loadTaxpayerData();
  const noTaxStates = getNoTaxStates();
  const supportedStates = getSupportedStates();

  const stateEntries = data.state_residency.length > 0
    ? data.state_residency
    : (data.states_filed ?? []).map((s) => ({ state: s, status: "full_year" as const }));

  const states: StateSummaryEntry[] = stateEntries.map((entry) => {
    const code = entry.state.toUpperCase();
    if (noTaxStates.includes(code)) {
      return { state: code, residency_status: entry.status, requires_return: false, calculator_available: false, note: `${code} has no state income tax — no return needed.` };
    }
    const hasCalculator = supportedStates.includes(code);
    return { state: code, residency_status: entry.status, requires_return: true, calculator_available: hasCalculator, note: hasCalculator ? `${code} return required. Built-in calculator available.` : `${code} return required. Calculation will be handled by tax API during form generation.` };
  });

  return { states, total_returns_needed: states.filter((s) => s.requires_return).length, no_tax_states: states.filter((s) => !s.requires_return).map((s) => s.state) };
}
