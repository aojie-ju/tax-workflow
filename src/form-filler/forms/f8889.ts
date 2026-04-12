import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm8889: FormMapper = (data) => {
  // Form 8889: Health Savings Accounts (HSAs)
  // topmostSubform[0].Page1[0].f1_1[0] = name
  // topmostSubform[0].Page1[0].f1_2[0] = SSN
  // c1_1[0]/c1_1[1] = Self-only (0) vs Family (1) HDHP coverage
  // f1_3[0] = Line 1: HSA contribution limit
  // f1_4[0] = Line 2: HSA contributions made
  // f1_5[0] = Line 3: Archer MSA contributions
  // f1_6[0] = Line 4: Additional contribution (age 55+)
  // f1_7[0] = Line 5: Total contribution limit (add lines 1, 3, 4)
  // f1_8[0] = Line 6: Employer contributions from W-2 Box 12 (code W)
  // f1_9[0] = Line 7: Qualified HSA funding distributions
  // f1_10[0] = Line 8: Total (add lines 6 and 7)
  // f1_11[0] = Line 9: Subtract line 8 from line 5
  // f1_12[0] = Line 10: Qualified HSA funding through IRA
  // f1_13[0] = Line 11: Qualified HSA contributions (lesser of 2 or 9)
  // f1_14[0] = Line 12: HSA deduction (line 13 if less than 2)
  // Part II: HSA distributions
  // f1_15[0] = Line 14a: Total distributions received
  // f1_16[0] = Line 14b: Qualified medical expenses
  // f1_17[0] = Line 15: Taxable HSA distributions
  // f1_18[0] = Line 16: Additional 20% tax
  // f1_19[0] = Line 17b: Earnings on excess contributions
  // c1_2[0] = checkbox
  // f1_20[0] onwards = additional lines
  // Part III (rollover contributions): f1_20..f1_24

  const hsaContributions = data.deductions.hsa_contributions ?? 0;

  // HSA contribution limits 2025: self-only $4,300, family $8,550
  // Default to self-only limit
  const contributionLimit = 4300;

  const fields: Record<string, string | boolean | number> = {
    // Header
    "topmostSubform[0].Page1[0].f1_1[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_2[0]": data.ssn,

    // Coverage type: self-only
    "topmostSubform[0].Page1[0].c1_1[0]": true,
    "topmostSubform[0].Page1[0].c1_1[1]": false,

    // Part I: Contributions
    // Line 1: Annual HSA contribution limit
    "topmostSubform[0].Page1[0].f1_3[0]": fmt(contributionLimit),
    // Line 2: Contributions made for the year
    "topmostSubform[0].Page1[0].f1_4[0]": fmt(Math.round(hsaContributions)),
    // Line 3: Archer MSA
    "topmostSubform[0].Page1[0].f1_5[0]": "0",
    // Line 4: Additional contribution (catch-up, age 55+)
    "topmostSubform[0].Page1[0].f1_6[0]": "0",
    // Line 5: Total contribution limit
    "topmostSubform[0].Page1[0].f1_7[0]": fmt(contributionLimit),
    // Line 6: Employer contributions
    "topmostSubform[0].Page1[0].f1_8[0]": "0",
    // Line 7: Qualified HSA funding
    "topmostSubform[0].Page1[0].f1_9[0]": "0",
    // Line 8: Total
    "topmostSubform[0].Page1[0].f1_10[0]": "0",
    // Line 9: Subtract line 8 from 5
    "topmostSubform[0].Page1[0].f1_11[0]": fmt(contributionLimit),
    // Line 10: Qualified funding distributions
    "topmostSubform[0].Page1[0].f1_12[0]": "0",
    // Line 11: Qualified contributions (lesser of line 2 or line 9)
    "topmostSubform[0].Page1[0].f1_13[0]": fmt(Math.round(Math.min(hsaContributions, contributionLimit))),
    // Line 12: HSA deduction
    "topmostSubform[0].Page1[0].f1_14[0]": fmt(Math.round(Math.min(hsaContributions, contributionLimit))),

    // Part II: Distributions (leave at 0 if no distributions)
    "topmostSubform[0].Page1[0].f1_15[0]": "0",
    "topmostSubform[0].Page1[0].f1_16[0]": "0",
    "topmostSubform[0].Page1[0].f1_17[0]": "0",
    "topmostSubform[0].Page1[0].f1_18[0]": "0",
    "topmostSubform[0].Page1[0].f1_19[0]": "0",

    // Part III: Rollover
    "topmostSubform[0].Page1[0].f1_20[0]": "0",
    "topmostSubform[0].Page1[0].f1_21[0]": "0",
    "topmostSubform[0].Page1[0].f1_22[0]": "0",
    "topmostSubform[0].Page1[0].f1_23[0]": "0",
    "topmostSubform[0].Page1[0].f1_24[0]": "0",
  };

  return { formId: "f8889", fields };
};
