import type { TaxpayerData } from "./schema.js";

export interface FicaRefundDetection {
  eligible: boolean;
  reason: string;
  total_erroneous_amount: number;
  employers: Array<{
    employer_name: string;
    employer_ein: string | undefined;
    social_security_withheld: number;
    medicare_withheld: number;
    subtotal: number;
  }>;
}

const EXEMPT_VISAS = ["F-1", "F-2", "J-1", "J-2", "M-1", "M-2", "Q-1", "Q-2"];

/**
 * IRS Pub. 519 ch. 8, IRC §3121(b)(19): F/J/M/Q exempt individuals are exempt
 * from FICA while they remain NRA for tax purposes. F-1/M-1 students: 5
 * calendar years. J-1 scholars: 2 of prior 6 calendar years.
 *
 * Detects W-2s with FICA withheld inside the exempt window, which indicates
 * employer error — the taxpayer can recover via Form 843 + 8316.
 */
export function detectErroneousFicaWithholding(data: TaxpayerData): FicaRefundDetection {
  const visa = data.visa_type?.toUpperCase() ?? "";
  if (!EXEMPT_VISAS.includes(visa)) {
    return {
      eligible: false,
      reason: "Not an exempt visa type.",
      total_erroneous_amount: 0,
      employers: [],
    };
  }
  if (data.residency_type !== "non_resident_alien") {
    return {
      eligible: false,
      reason: `Residency type is ${data.residency_type}; FICA exemption only applies while nonresident alien.`,
      total_erroneous_amount: 0,
      employers: [],
    };
  }
  const years = data.exempt_individual?.years_in_us ?? 0;
  const exemptType = data.exempt_individual?.type;
  // IRC §3121(b)(19): F-1/M-1 students are exempt for 5 calendar years
  // (years 1 through 5 inclusive). Year 6+ is past the window. Per the
  // `years_in_us` convention in schema.ts, that means years_in_us > 5.
  if (exemptType === "student" && years > 5) {
    return {
      eligible: false,
      reason: `F-1/M-1 students are FICA-exempt for 5 calendar years. With years_in_us=${years}, you are past the window.`,
      total_erroneous_amount: 0,
      employers: [],
    };
  }
  if ((exemptType === "scholar" || exemptType === "trainee") && years >= 2) {
    return {
      eligible: false,
      reason: "J-1/Q scholars/trainees are FICA-exempt for 2 of the prior 6 calendar years; verify your specific case.",
      total_erroneous_amount: 0,
      employers: [],
    };
  }

  const employers = data.income.w2
    .filter((w) => (w.social_security_withheld ?? 0) > 0 || (w.medicare_withheld ?? 0) > 0)
    .map((w) => ({
      employer_name: w.employer,
      employer_ein: w.employer_ein,
      social_security_withheld: w.social_security_withheld ?? 0,
      medicare_withheld: w.medicare_withheld ?? 0,
      subtotal: (w.social_security_withheld ?? 0) + (w.medicare_withheld ?? 0),
    }));
  const total = employers.reduce((s, e) => s + e.subtotal, 0);

  return {
    eligible: total > 0,
    reason:
      total > 0
        ? `Within FICA-exempt window on ${visa} visa; ${employers.length} employer(s) withheld FICA totaling $${total.toFixed(2)}.`
        : "Exempt window verified, but no FICA was withheld on W-2s.",
    total_erroneous_amount: total,
    employers,
  };
}
