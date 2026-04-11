// src/nra/substantial-presence-test.ts
import type { SPTResult } from "./types.js";

// Visa types exempt from SPT counting, with their exemption period in years
const EXEMPT_VISAS: Record<string, number> = {
  "F-1": 5,
  "F-2": 5,
  "M-1": 5,
  "M-2": 5,
  "J-1": 2,
  "J-2": 2,
  "Q-1": 2,
  "Q-2": 2,
};

interface DaysInput {
  current_year: number;
  prior_year_1: number;
  prior_year_2: number;
}

export function calculateSPT(
  days: DaysInput,
  visaType?: string,
  yearsInUS?: number
): SPTResult {
  const currentYearDays = days.current_year;

  // Check visa exemption
  if (visaType && visaType in EXEMPT_VISAS) {
    const exemptionYears = EXEMPT_VISAS[visaType];
    const years = yearsInUS ?? 0;
    if (years <= exemptionYears) {
      const weighted = Math.floor(currentYearDays + days.prior_year_1 / 3 + days.prior_year_2 / 6);
      return {
        meets_spt: false,
        weighted_days: weighted,
        current_year_days: currentYearDays,
        is_exempt: true,
        exempt_reason: `${visaType} visa holders are exempt from SPT for the first ${exemptionYears} years in the US (currently year ${years}).`,
        recommendation: "non_resident_alien",
        details: `Exempt from Substantial Presence Test due to ${visaType} visa status.`,
      };
    }
  }

  // Must have at least 31 days in current year
  if (currentYearDays < 31) {
    const weighted = Math.floor(currentYearDays + days.prior_year_1 / 3 + days.prior_year_2 / 6);
    return {
      meets_spt: false,
      weighted_days: weighted,
      current_year_days: currentYearDays,
      is_exempt: false,
      recommendation: "non_resident_alien",
      details: `Does not meet SPT: fewer than 31 days present in current year (${currentYearDays} days).`,
    };
  }

  // Calculate weighted days: current + prior_year_1/3 + prior_year_2/6
  const weightedDays = Math.floor(
    currentYearDays + days.prior_year_1 / 3 + days.prior_year_2 / 6
  );

  const meetsSPT = weightedDays >= 183;

  return {
    meets_spt: meetsSPT,
    weighted_days: weightedDays,
    current_year_days: currentYearDays,
    is_exempt: false,
    recommendation: meetsSPT ? "resident_alien" : "non_resident_alien",
    details: meetsSPT
      ? `Meets Substantial Presence Test: ${weightedDays} weighted days (${currentYearDays} + ${days.prior_year_1}/3 + ${days.prior_year_2}/6 = ${weightedDays} >= 183).`
      : `Does not meet Substantial Presence Test: ${weightedDays} weighted days (${currentYearDays} + ${days.prior_year_1}/3 + ${days.prior_year_2}/6 = ${weightedDays} < 183).`,
  };
}
