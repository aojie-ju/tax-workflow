import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm8812: FormMapper = (data, federalResult) => {
  // Form 8812: Credits for Qualifying Children and Other Dependents
  // Page 1:
  //   topmostSubform[0].Page1[0].p1-t1[0] = name (and SSN combined)
  //   p1-t4[0] = Line 4: number of qualifying children
  //   p1-t5[0] = Line 5: multiply line 4 by $2,000
  //   p1-t6[0] = Line 6: other dependents count
  //   p1-t7[0] = Line 7: multiply line 6 by $500
  //   p1-t8[0] = Line 8: add lines 5 and 7
  //   p1-t9[0] = Line 9: AGI
  //   p1-t10[0] = Line 10: AGI threshold
  //   p1-t11[0] = Line 11: subtract threshold from AGI
  //   p1-t12[0] = Line 12: divide by $2,500
  //   p1-t13[0] = Line 13: phase-out amount
  //   p1-t14[0] = Line 14: CTC before limitation
  //   p1-t15[0] = Line 15: tax liability
  //   p1-t16[0] = Line 16: nonrefundable CTC
  //   p1-t17[0] = Line 17: additional CTC (refundable)
  //   ... p1-t32[0] various calculation lines
  // Page 2 (ACTC worksheet): p2-t1..p2-t4

  const qualifyingChildren = data.credits.children.filter(
    (c) => c.qualifying === true || c.qualifying === undefined,
  );
  const otherDependents = data.dependents.filter(
    (d) => !d.qualifying_child && d.qualifying_relative,
  );

  const numQC = qualifyingChildren.length;
  const numOD = otherDependents.length;

  // CTC amounts: $2,000 per qualifying child, $500 per other dependent
  const ctcBase = numQC * 2000;
  const odcBase = numOD * 500;
  const totalCTC = ctcBase + odcBase;

  // Phase-out: reduce by $50 per $1,000 (or fraction) of AGI over threshold
  // Threshold: $400,000 MFJ, $200,000 all others
  const agi = federalResult.agi;
  const isJoint = data.filing_status === "married_filing_jointly";
  const phaseoutThreshold = isJoint ? 400000 : 200000;
  const agOverThreshold = Math.max(0, agi - phaseoutThreshold);
  const phaseoutAmount = Math.ceil(agOverThreshold / 1000) * 50;
  const ctcAfterPhaseout = Math.max(0, totalCTC - phaseoutAmount);

  // Tax liability available to absorb CTC
  const taxLiability = federalResult.total_tax;
  const nonrefundableCTC = Math.min(ctcAfterPhaseout, taxLiability);
  const remainingCTC = ctcAfterPhaseout - nonrefundableCTC;

  // Additional CTC (refundable): 15% of earned income over $2,500
  const wages = data.income.w2.reduce((sum, w) => sum + w.wages, 0);
  const necIncome = data.income["1099_nec"].reduce((sum, n) => sum + n.nonemployee_compensation, 0);
  const earnedIncome = wages + necIncome;
  const actcBase = Math.max(0, earnedIncome - 2500) * 0.15;
  const additionalCTC = Math.min(remainingCTC, Math.round(actcBase));

  const fields: Record<string, string | boolean | number> = {
    // Header: name + SSN
    "topmostSubform[0].Page1[0].p1-t1[0]": `${data.first_name} ${data.last_name}  ${data.ssn}`,

    // Line 4: Number of qualifying children
    "topmostSubform[0].Page1[0].p1-t4[0]": numQC.toString(),
    // Line 5: $2,000 × qualifying children
    "topmostSubform[0].Page1[0].p1-t5[0]": fmt(ctcBase),
    // Line 6: Other dependents
    "topmostSubform[0].Page1[0].p1-t6[0]": numOD.toString(),
    // Line 7: $500 × other dependents
    "topmostSubform[0].Page1[0].p1-t7[0]": fmt(odcBase),
    // Line 8: Total (lines 5 + 7)
    "topmostSubform[0].Page1[0].p1-t8[0]": fmt(totalCTC),
    // Line 9: AGI
    "topmostSubform[0].Page1[0].p1-t9[0]": fmt(Math.round(agi)),
    // Line 10: Threshold
    "topmostSubform[0].Page1[0].p1-t10[0]": fmt(phaseoutThreshold),
    // Line 11: AGI over threshold
    "topmostSubform[0].Page1[0].p1-t11[0]": fmt(Math.round(agOverThreshold)),
    // Line 12: Phase-out multiplier
    "topmostSubform[0].Page1[0].p1-t12[0]": fmt(Math.ceil(agOverThreshold / 1000)),
    // Line 13: Phase-out amount
    "topmostSubform[0].Page1[0].p1-t13[0]": fmt(phaseoutAmount),
    // Line 14: CTC after phase-out
    "topmostSubform[0].Page1[0].p1-t14[0]": fmt(ctcAfterPhaseout),
    // Line 15: Tax liability
    "topmostSubform[0].Page1[0].p1-t15[0]": fmt(Math.round(taxLiability)),
    // Line 16: Nonrefundable CTC
    "topmostSubform[0].Page1[0].p1-t16[0]": fmt(nonrefundableCTC),
    // Line 17: Additional CTC
    "topmostSubform[0].Page1[0].p1-t17[0]": fmt(additionalCTC),
    // Lines 18-32: ACTC calculation
    "topmostSubform[0].Page1[0].p1-t18[0]": fmt(additionalCTC),
    "topmostSubform[0].Page1[0].p1-t19[0]": "0",
    "topmostSubform[0].Page1[0].p1-t20[0]": "0",
    "topmostSubform[0].Page1[0].p1-t21[0]": "0",
    "topmostSubform[0].Page1[0].p1-t22[0]": "0",
    "topmostSubform[0].Page1[0].p1-t23[0]": "0",
    "topmostSubform[0].Page1[0].p1-t24[0]": fmt(Math.round(earnedIncome)),
    "topmostSubform[0].Page1[0].p1-t25[0]": "2500",
    "topmostSubform[0].Page1[0].p1-t26[0]": fmt(Math.max(0, Math.round(earnedIncome - 2500))),
    "topmostSubform[0].Page1[0].p1-t27[0]": fmt(Math.round(actcBase)),
    "topmostSubform[0].Page1[0].p1-t28[0]": "0",
    "topmostSubform[0].Page1[0].p1-t29[0]": fmt(additionalCTC),
    "topmostSubform[0].Page1[0].p1-t30[0]": fmt(additionalCTC),
    "topmostSubform[0].Page1[0].p1-t31[0]": fmt(additionalCTC),
    "topmostSubform[0].Page1[0].p1-t32[0]": fmt(additionalCTC),

    // Page 2: ACTC worksheet
    "topmostSubform[0].Page2[0].Line4aChartTable[0].Line4aChartTableRow5[0].EarnedIncome[0].EarnedIncomeCalc[0].p2-t1[0]": fmt(Math.round(earnedIncome)),
    "topmostSubform[0].Page2[0].Line4aChartTable[0].Line4aChartTableRow5[0].EarnedIncome[0].SubtractAmounts[0].p2-t2[0]": "2500",
    "topmostSubform[0].Page2[0].Line4aChartTable[0].Line4aChartTableRow5[0].EarnedIncome[0].AddNontaxable[0].p2-t3[0]": "0",
    "topmostSubform[0].Page2[0].Line4aChartTable[0].Line4aChartTableRow5[0].EarnedIncome[0].p2-t4[0]": fmt(additionalCTC),
  };

  return { formId: "f8812", fields };
};
