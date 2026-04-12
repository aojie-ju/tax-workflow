import { describe, it, expect } from "vitest";
import { selectRequiredForms } from "../../src/form-filler/form-selector.js";

// Minimal base mock data
const baseData = {
  residency_type: "citizen",
  income: {
    w2: [],
    "1099_nec": [],
    "1099_int": [],
    "1099_div": [],
    "1099_b": [],
    "1099_r": [],
    ssa_1099: [],
    schedule_e_rental: [],
  },
  deductions: {
    hsa_contributions: 0,
    student_loan_interest: 0,
    educator_expenses: 0,
  },
  credits: {
    children: [],
    education: [],
    retirement_savers: false,
    energy_credits: [],
    earned_income: false,
  },
  states_filed: [] as string[],
  state_residency: [],
} as any;

const baseFederalResult = {
  agi: 50000,
  standard_deduction: 15000,
  itemized_deduction: 0,
  deduction_used: 15000,
  taxable_income: 35000,
  bracket_tax: 4000,
  credits_applied: 0,
  total_tax: 4000,
  total_withheld: 5000,
  refund_or_owed: 1000,
  effective_rate: 0.08,
} as any;

function ids(forms: ReturnType<typeof selectRequiredForms>): string[] {
  return forms.map((f) => f.id);
}

describe("selectRequiredForms", () => {
  it("always includes f1040 for citizens", () => {
    const forms = selectRequiredForms(baseData, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f1040");
    expect(ids(forms)).not.toContain("f1040nr");
  });

  it("includes schedule-d + f8949 when 1099-B present", () => {
    const data = {
      ...baseData,
      income: {
        ...baseData.income,
        "1099_b": [
          { description: "AAPL", proceeds: 1000, cost_basis: 800, long_term: true },
        ],
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f1040sd");
    expect(ids(forms)).toContain("f8949");
  });

  it("includes f1040nr (not f1040) for non-resident alien", () => {
    const data = { ...baseData, residency_type: "non_resident_alien" } as any;
    const nraResult = {
      form_type: "1040-NR",
      forms_required: [],
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], nraResult);
    expect(ids(forms)).toContain("f1040nr");
    expect(ids(forms)).not.toContain("f1040");
  });

  it("includes state forms based on states_filed", () => {
    const data = { ...baseData, states_filed: ["IL", "CA"] } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("il-1040");
    expect(ids(forms)).toContain("ca-540");
    expect(ids(forms)).not.toContain("ny-it201");
  });

  it("includes schedule-1 when above-the-line deductions exist", () => {
    const data = {
      ...baseData,
      deductions: {
        ...baseData.deductions,
        student_loan_interest: 500,
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f1040s1");
  });

  it("includes f1040v when tax owed (refund_or_owed < 0)", () => {
    const federalResult = { ...baseFederalResult, refund_or_owed: -500 } as any;
    const forms = selectRequiredForms(baseData, federalResult, [], null);
    expect(ids(forms)).toContain("f1040v");
  });

  it("includes f8889 when HSA contributions > 0", () => {
    const data = {
      ...baseData,
      deductions: {
        ...baseData.deductions,
        hsa_contributions: 3000,
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f8889");
  });

  it("does NOT include schedule-b when interest < 1500", () => {
    const data = {
      ...baseData,
      income: {
        ...baseData.income,
        "1099_int": [{ payer: "Bank", amount: 500 }],
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).not.toContain("f1040sb");
  });

  it("includes schedule-b when interest > 1500", () => {
    const data = {
      ...baseData,
      income: {
        ...baseData.income,
        "1099_int": [{ payer: "Bank", amount: 2000 }],
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f1040sb");
  });

  it("includes both f1040 and f1040nr for dual_status", () => {
    const data = { ...baseData, residency_type: "dual_status" } as any;
    const nraResult = {
      form_type: "1040-dual-status",
      forms_required: [],
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], nraResult);
    expect(ids(forms)).toContain("f1040");
    expect(ids(forms)).toContain("f1040nr");
  });

  it("includes schedule-c and schedule-se when 1099-NEC present", () => {
    const data = {
      ...baseData,
      income: {
        ...baseData.income,
        "1099_nec": [{ payer: "Client", nonemployee_compensation: 5000 }],
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f1040sc");
    expect(ids(forms)).toContain("f1040sse");
  });

  it("includes f8843 when nraResult requires it", () => {
    const data = { ...baseData, residency_type: "non_resident_alien" } as any;
    const nraResult = {
      form_type: "1040-NR",
      forms_required: ["Form 8843"],
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], nraResult);
    expect(ids(forms)).toContain("f8843");
  });

  it("includes schedule-a when itemized > standard deduction", () => {
    const federalResult = {
      ...baseFederalResult,
      itemized_deduction: 20000,
      standard_deduction: 15000,
    } as any;
    const forms = selectRequiredForms(baseData, federalResult, [], null);
    expect(ids(forms)).toContain("f1040sa");
  });

  it("includes f8863 and schedule-3 when education credits present", () => {
    const data = {
      ...baseData,
      credits: {
        ...baseData.credits,
        education: [
          {
            student_name: "Alice",
            institution: "State U",
            tuition_paid: 5000,
            credit_type: "american_opportunity",
          },
        ],
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f8863");
    expect(ids(forms)).toContain("f1040s3");
  });

  it("includes f8812 when child credits present", () => {
    const data = {
      ...baseData,
      credits: {
        ...baseData.credits,
        children: [
          { name: "Billy", date_of_birth: "2015-03-01", qualifying: true },
        ],
      },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f8812");
  });

  it("includes schedule-eic when earned_income is true", () => {
    const data = {
      ...baseData,
      credits: { ...baseData.credits, earned_income: true },
    } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("f1040sei");
  });

  it("includes NY state form for NY in states_filed", () => {
    const data = { ...baseData, states_filed: ["NY"] } as any;
    const forms = selectRequiredForms(data, baseFederalResult, [], null);
    expect(ids(forms)).toContain("ny-it201");
  });
});
