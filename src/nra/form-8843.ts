// src/nra/form-8843.ts

export interface Form8843Data {
  tax_year: number;
  visa_type: string;
  exempt_type: string;
  institution: string;
  program_director: string | null;
  days_present_current_year: number;
  days_present_prior_year_1: number;
  days_present_prior_year_2: number;
  requires_mailing: true; // 8843 cannot be e-filed
}

const FORM_8843_VISA_TYPES = new Set([
  "F-1", "F-2",
  "J-1", "J-2",
  "M-1", "M-2",
  "Q-1", "Q-2",
]);

export function requiresForm8843(visaType?: string): boolean {
  if (!visaType) return false;
  return FORM_8843_VISA_TYPES.has(visaType);
}

interface Form8843Input {
  tax_year: number;
  visa_type?: string;
  us_presence_days?: {
    current_year: number;
    prior_year_1: number;
    prior_year_2: number;
  };
  exempt_individual?: {
    type: string;
    institution: string;
    program_director?: string;
    visa_type: string;
    years_in_us: number;
  };
}

export function generateForm8843Data(data: Form8843Input): Form8843Data {
  const exempt = data.exempt_individual;
  const days = data.us_presence_days;

  return {
    tax_year: data.tax_year,
    visa_type: exempt?.visa_type ?? data.visa_type ?? "",
    exempt_type: exempt?.type ?? "",
    institution: exempt?.institution ?? "",
    program_director: exempt?.program_director ?? null,
    days_present_current_year: days?.current_year ?? 0,
    days_present_prior_year_1: days?.prior_year_1 ?? 0,
    days_present_prior_year_2: days?.prior_year_2 ?? 0,
    requires_mailing: true,
  };
}
