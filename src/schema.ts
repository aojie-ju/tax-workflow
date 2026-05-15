import { z } from "zod";

// ── Primitive helpers ──────────────────────────────────────────────────────────

const ssnSchema = z
  .string()
  .regex(/^\d{3}-\d{2}-\d{4}$/, "SSN must be in the format XXX-XX-XXXX");

const einSchema = z
  .string()
  .regex(/^\d{2}-\d{7}$/, "EIN must be in the format XX-XXXXXXX")
  .optional();

const nonneg = z.number().nonnegative("Monetary values must be nonnegative");

// ── Address ───────────────────────────────────────────────────────────────────

const addressSchema = z.object({
  street: z.string().min(1),
  city: z.string().min(1),
  state: z.string().length(2, "State must be a 2-character abbreviation"),
  zip: z
    .string()
    .regex(/^\d{5}(-\d{4})?$/, "ZIP must be 5 or 9 digits (XXXXX or XXXXX-XXXX)"),
});

// ── Dependents ────────────────────────────────────────────────────────────────

const dependentSchema = z.object({
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  ssn: ssnSchema.optional(),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  relationship: z.string().min(1),
  months_in_home: z.number().int().min(0).max(12).optional(),
  qualifying_child: z.boolean().optional(),
  qualifying_relative: z.boolean().optional(),
  requires_itin: z.boolean().optional(),
});

// ── Income Forms ──────────────────────────────────────────────────────────────

const w2Schema = z.object({
  employer: z.string().min(1),
  employer_ein: einSchema,
  wages: nonneg,
  federal_withheld: nonneg,
  state_withheld: nonneg,
  social_security_wages: nonneg.optional(),
  social_security_withheld: nonneg.optional(),
  medicare_wages: nonneg.optional(),
  medicare_withheld: nonneg.optional(),
  local_withheld: nonneg.optional(),
});

const form1099NecSchema = z.object({
  payer: z.string().min(1),
  payer_ein: einSchema,
  nonemployee_compensation: nonneg,
  federal_withheld: nonneg.optional(),
});

const form1099IntSchema = z.object({
  payer: z.string().min(1),
  amount: nonneg,
  federal_withheld: nonneg.optional(),
  us_savings_bonds: nonneg.optional(),
  tax_exempt_interest: nonneg.optional(),
});

const form1099DivSchema = z.object({
  payer: z.string().min(1),
  ordinary: nonneg,
  qualified: nonneg.optional(),
  total_capital_gain: nonneg.optional(),
  federal_withheld: nonneg.optional(),
  exempt_interest_dividends: nonneg.optional(),
});

const form1099BSchema = z.object({
  description: z.string().min(1),
  proceeds: nonneg,
  cost_basis: nonneg,
  date_acquired: z.string().optional(),
  date_sold: z.string().optional(),
  long_term: z.boolean(),
  federal_withheld: nonneg.optional(),
});

const form1099RSchema = z.object({
  payer: z.string().min(1),
  gross_distribution: nonneg,
  taxable_amount: nonneg.optional(),
  federal_withheld: nonneg.optional(),
  distribution_code: z.string().optional(),
  ira_sep_simple: z.boolean().optional(),
});

const ssa1099Schema = z.object({
  net_benefits: nonneg,
  repayment: nonneg.optional(),
});

const scheduleERentalSchema = z.object({
  property_address: z.string().min(1),
  rents_received: nonneg,
  advertising: nonneg.optional(),
  auto_travel: nonneg.optional(),
  cleaning_maintenance: nonneg.optional(),
  commissions: nonneg.optional(),
  insurance: nonneg.optional(),
  legal_professional: nonneg.optional(),
  management_fees: nonneg.optional(),
  mortgage_interest: nonneg.optional(),
  other_interest: nonneg.optional(),
  repairs: nonneg.optional(),
  supplies: nonneg.optional(),
  taxes: nonneg.optional(),
  utilities: nonneg.optional(),
  depreciation: nonneg.optional(),
  other_expenses: nonneg.optional(),
});

// ── Income ────────────────────────────────────────────────────────────────────

const incomeSchema = z.object({
  w2: z.array(w2Schema).default([]),
  "1099_nec": z.array(form1099NecSchema).default([]),
  "1099_int": z.array(form1099IntSchema).default([]),
  "1099_div": z.array(form1099DivSchema).default([]),
  "1099_b": z.array(form1099BSchema).default([]),
  "1099_r": z.array(form1099RSchema).default([]),
  ssa_1099: z.array(ssa1099Schema).default([]),
  schedule_e_rental: z.array(scheduleERentalSchema).default([]),
});

// ── Deductions ────────────────────────────────────────────────────────────────

const deductionsSchema = z.object({
  mortgage_interest: nonneg.optional().default(0),
  state_local_taxes: nonneg.optional().default(0),
  charitable_cash: nonneg.optional().default(0),
  charitable_noncash: nonneg.optional().default(0),
  medical_expenses: nonneg.optional().default(0),
  student_loan_interest: nonneg.optional().default(0),
  hsa_contributions: nonneg.optional().default(0),
  educator_expenses: nonneg.optional().default(0),
  home_office: nonneg.optional(),
  vehicle_business_miles: nonneg.optional(),
  other_itemized: nonneg.optional(),
});

// ── Credits ───────────────────────────────────────────────────────────────────

const childCreditSchema = z.object({
  name: z.string().min(1),
  ssn: ssnSchema.optional(),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  qualifying: z.boolean().optional(),
});

const educationCreditSchema = z.object({
  student_name: z.string().min(1),
  institution: z.string().min(1),
  tuition_paid: nonneg,
  form_1098t: z.boolean().optional(),
  credit_type: z.enum(["american_opportunity", "lifetime_learning"]).optional(),
});

const energyCreditSchema = z.object({
  description: z.string().min(1),
  amount: nonneg,
  credit_type: z.string().optional(),
});

const creditsSchema = z.object({
  children: z.array(childCreditSchema).default([]),
  education: z.array(educationCreditSchema).default([]),
  retirement_savers: z.boolean().default(false),
  energy_credits: z.array(energyCreditSchema).default([]),
  child_care: z
    .object({
      qualifying_expenses: nonneg,
      provider_name: z.string().optional(),
      provider_ein: einSchema,
    })
    .optional(),
  earned_income: z.boolean().optional(),
  premium_tax_credit: nonneg.optional(),
});

// ── Bank Account ──────────────────────────────────────────────────────────────

const bankAccountSchema = z.object({
  routing_number: z
    .string()
    .regex(/^\d{9}$/, "Routing number must be exactly 9 digits"),
  account_number: z.string().min(1),
  account_type: z.enum(["checking", "savings"]),
});

// ── ITIN Application (Form W-7) ──────────────────────────────────────────────

const itinApplicationSchema = z.object({
  applicant_type: z.enum(["primary", "spouse", "dependent"]),
  dependent_name: z.string().optional(),
  reason_codes: z.array(z.enum(["a", "b", "c", "d", "e", "f", "g", "h"])).min(1),
  country_of_citizenship: z.string().min(1),
  foreign_tax_id: z.string().optional(),
  visa_type: z.string().optional(),
  visa_expiration: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  us_mailing_address: addressSchema.optional(),
  foreign_address: z.object({
    street: z.string().min(1),
    city: z.string().min(1),
    state_province: z.string().optional(),
    postal_code: z.string().optional(),
    country: z.string().min(1),
  }),
});

// ── FICA Refund (Forms 843 + 8316) ───────────────────────────────────────────

const ficaRefundSchema = z.object({
  /** Did you make a written request to your employer for the FICA refund? Required to file Form 843. */
  employer_request_made: z.boolean(),
  employer_request_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  employer_response: z.enum(["denied", "no_response", "partial_refund"]).optional(),
  /** W-2 box 4 amount */
  social_security_withheld: nonneg,
  /** W-2 box 6 amount */
  medicare_withheld: nonneg,
  employer_name: z.string().min(1),
  employer_ein: einSchema,
  period_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// ── Top-level Taxpayer Schema ─────────────────────────────────────────────────

export const taxpayerSchema = z.object({
  tax_year: z.number().int().min(2020).max(2030),
  ssn: ssnSchema,
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD")
    .optional(),
  filing_status: z.enum([
    "single",
    "married_filing_jointly",
    "married_filing_separately",
    "head_of_household",
    "qualifying_surviving_spouse",
  ]),
  spouse_ssn: ssnSchema.optional(),
  spouse_first_name: z.string().optional(),
  spouse_last_name: z.string().optional(),
  spouse_date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  address: addressSchema,
  dependents: z.array(dependentSchema).default([]),
  income: incomeSchema,
  deductions: deductionsSchema,
  credits: creditsSchema,
  prior_year_agi: z.number().optional(),
  bank_account: bankAccountSchema.optional(),
  itin_applications: z.array(itinApplicationSchema).default([]),
  states_filed: z.array(z.string().length(2)).default([]),
  state_residency: z.array(z.object({
    state: z.string().length(2),
    status: z.enum(["full_year", "part_year", "non_resident"]),
    months_resided: z.number().int().min(0).max(12).optional(),
    state_wages: z.number().nonnegative().optional(),
  })).default([]),
  residency_type: z.enum(["citizen", "resident_alien", "non_resident_alien", "dual_status"]).default("citizen"),
  visa_type: z.string().optional(),
  visa_start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  residency_change_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  country_of_tax_residence: z.string().optional(),
  us_presence_days: z.object({
    current_year: z.number().int().min(0).max(366),
    prior_year_1: z.number().int().min(0).max(366),
    prior_year_2: z.number().int().min(0).max(366),
  }).optional(),
  exempt_individual: z.object({
    type: z.enum(["student", "scholar", "trainee"]),
    institution: z.string().min(1),
    program_director: z.string().optional(),
    visa_type: z.string().min(1),
    /**
     * Count of calendar years the individual has been present in the US,
     * INCLUDING the current tax year. Convention:
     *   - `years_in_us: 1` = first calendar year of US presence
     *   - `years_in_us: 5` = fifth calendar year (last year in the F-1/M-1
     *     student FICA-exempt window per IRC §3121(b)(19))
     *   - `years_in_us: 6` = sixth calendar year — past the student window
     * Any partial calendar year of US presence counts as a full year for
     * substantial-presence / exempt-individual purposes (Pub. 519 ch. 1).
     */
    years_in_us: z.number().int().min(0),
  }).optional(),
  treaty: z.object({
    country: z.string().min(1),
    article: z.string().min(1),
    benefit_type: z.string().min(1),
    exempt_amount: z.number().nonnegative().optional(),
    exempt_years: z.number().int().optional(),
  }).optional(),
  occupation: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  fica_refund: ficaRefundSchema.optional(),
});

// ── Exported Type ─────────────────────────────────────────────────────────────

export type TaxpayerData = z.infer<typeof taxpayerSchema>;
