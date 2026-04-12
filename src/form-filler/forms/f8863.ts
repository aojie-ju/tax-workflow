import type { FormMapper } from "../types.js";

const fmt = (n: number): string => Math.round(n).toString();

export const mapForm8863: FormMapper = (data, federalResult) => {
  // Form 8863: Education Credits (American Opportunity and Lifetime Learning Credits)
  // Page 1:
  //   topmostSubform[0].Page1[0].f1_1[0] = name
  //   SocialSecurity[0].f1_2[0] = SSN part 1
  //   SocialSecurity[0].f1_3[0] = SSN part 2
  //   SocialSecurity[0].f1_4[0] = SSN part 3
  //   f1_5[0] = Line 1: AOTC from Part III
  //   f1_6[0] = Line 2: Total AOTC from all students
  //   f1_7[0] = Line 3: AGI
  //   f1_8[0] = Line 4: AGI threshold
  //   f1_9[0] = Line 5: Subtract line 4 from 3
  //   f1_10[0] = Line 6: Divide line 5
  //   f1_11[0] = Line 7: Multiply line 2 by line 6 decimal
  //   f1_12[0] = Line 8: AOTC nonrefundable portion
  //   f1_13[0] = Line 9: AOTC refundable portion
  //   f1_14[0] = Line 10: LLC amounts
  //   ...
  //   f1_25[0] = Line 19: Total education credits
  // Page 2:
  //   f2_1[0] = name
  //   SSN[0].f2_2/f2_3/f2_4 = SSN
  //   f2-5[0] = student name
  //   StudentSSN[0].f2_6/f2_7/f2_8 = student SSN
  //   Line22a[0]: AOTC per student
  //   Line22b[0]: LLC per student

  const educationCredits = data.credits.education;
  const agi = federalResult.agi;

  // AOTC phase-out: $80,000-$90,000 single, $160,000-$180,000 MFJ
  const isJoint = data.filing_status === "married_filing_jointly";
  const aotcPhaseoutStart = isJoint ? 160000 : 80000;
  const aotcPhaseoutEnd = isJoint ? 180000 : 90000;
  const aotcPhaseoutRange = aotcPhaseoutEnd - aotcPhaseoutStart;

  // Calculate AOTC phase-out factor
  let aotcPhaseFactor = 1;
  if (agi > aotcPhaseoutStart) {
    aotcPhaseFactor = Math.max(
      0,
      1 - (agi - aotcPhaseoutStart) / aotcPhaseoutRange,
    );
  }

  // LLC phase-out: same thresholds
  let llcPhaseFactor = 1;
  const llcPhaseoutStart = isJoint ? 160000 : 80000;
  const llcPhaseoutEnd = isJoint ? 180000 : 90000;
  if (agi > llcPhaseoutStart) {
    llcPhaseFactor = Math.max(
      0,
      1 - (agi - llcPhaseoutStart) / (llcPhaseoutEnd - llcPhaseoutStart),
    );
  }

  // Calculate per-student credits
  let totalAOTC = 0;
  let totalLLC = 0;
  const aotcStudents = educationCredits.filter(
    (e) => e.credit_type === "american_opportunity" || !e.credit_type,
  );
  const llcStudents = educationCredits.filter(
    (e) => e.credit_type === "lifetime_learning",
  );

  aotcStudents.forEach((edu) => {
    // AOTC: 100% of first $2,000 + 25% of next $2,000 = max $2,500
    const firstTier = Math.min(edu.tuition_paid, 2000);
    const secondTier = Math.min(Math.max(edu.tuition_paid - 2000, 0), 2000);
    const creditRaw = firstTier + secondTier * 0.25;
    totalAOTC += creditRaw * aotcPhaseFactor;
  });

  llcStudents.forEach((edu) => {
    // LLC: 20% of first $10,000 = max $2,000 per return
    const creditRaw = Math.min(edu.tuition_paid * 0.2, 2000);
    totalLLC += creditRaw * llcPhaseFactor;
  });

  totalAOTC = Math.round(totalAOTC);
  totalLLC = Math.round(totalLLC);
  // AOTC: 60% nonrefundable, 40% refundable
  const aotcNonrefundable = Math.round(totalAOTC * 0.6);
  const aotcRefundable = Math.round(totalAOTC * 0.4);
  const totalCredit = aotcNonrefundable + aotcRefundable + totalLLC;

  // Parse SSN parts
  const ssnParts = data.ssn.replace(/-/g, "");
  const ssn1 = ssnParts.slice(0, 3);
  const ssn2 = ssnParts.slice(3, 5);
  const ssn3 = ssnParts.slice(5);

  const fields: Record<string, string | boolean | number> = {
    // Page 1 header
    "topmostSubform[0].Page1[0].f1_1[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].SocialSecurity[0].f1_2[0]": ssn1,
    "topmostSubform[0].Page1[0].SocialSecurity[0].f1_3[0]": ssn2,
    "topmostSubform[0].Page1[0].SocialSecurity[0].f1_4[0]": ssn3,

    // Line 1: AOTC credit amount
    "topmostSubform[0].Page1[0].f1_5[0]": fmt(totalAOTC),
    // Line 2: Total AOTC
    "topmostSubform[0].Page1[0].f1_6[0]": fmt(totalAOTC),
    // Line 3: AGI
    "topmostSubform[0].Page1[0].f1_7[0]": fmt(Math.round(agi)),
    // Line 4: AGI threshold
    "topmostSubform[0].Page1[0].f1_8[0]": fmt(aotcPhaseoutStart),
    // Line 5: Subtract
    "topmostSubform[0].Page1[0].f1_9[0]": fmt(Math.max(0, Math.round(agi - aotcPhaseoutStart))),
    // Line 6: Phase-out amount
    "topmostSubform[0].Page1[0].f1_10[0]": fmt(aotcPhaseoutRange),
    // Line 7: Phase-out AOTC
    "topmostSubform[0].Page1[0].f1_11[0]": fmt(totalAOTC),
    // Line 8: AOTC nonrefundable
    "topmostSubform[0].Page1[0].f1_12[0]": fmt(aotcNonrefundable),
    // Line 9: LLC credit
    "topmostSubform[0].Page1[0].f1_13[0]": fmt(totalLLC),
    // Line 14: LLC after phase-out
    "topmostSubform[0].Page1[0].f1_14[0]": fmt(totalLLC),
    // Additional calc lines
    "topmostSubform[0].Page1[0].f1_15[0]": fmt(totalLLC),
    "topmostSubform[0].Page1[0].f1_16[0]": "0",
    "topmostSubform[0].Page1[0].f1_17[0]": fmt(totalLLC),
    "topmostSubform[0].Page1[0].f1_18[0]": fmt(aotcNonrefundable),
    "topmostSubform[0].Page1[0].f1_19[0]": fmt(aotcNonrefundable + totalLLC),
    "topmostSubform[0].Page1[0].f1_20[0]": "0",
    "topmostSubform[0].Page1[0].f1_21[0]": fmt(aotcNonrefundable + totalLLC),
    // Line 8c: Refundable AOTC (40%)
    "topmostSubform[0].Page1[0].f1_22[0]": fmt(totalAOTC),
    "topmostSubform[0].Page1[0].f1_23[0]": fmt(aotcRefundable),
    "topmostSubform[0].Page1[0].f1_24[0]": fmt(aotcRefundable),
    // Total education credits
    "topmostSubform[0].Page1[0].f1_25[0]": fmt(totalCredit),
  };

  // Page 2 — first student
  if (educationCredits[0]) {
    const student = educationCredits[0];
    fields["topmostSubform[0].Page2[0].f2_1[0]"] = `${data.first_name} ${data.last_name}`;
    fields["topmostSubform[0].Page2[0].SSN[0].f2_2[0]"] = ssn1;
    fields["topmostSubform[0].Page2[0].SSN[0].f2_3[0]"] = ssn2;
    fields["topmostSubform[0].Page2[0].SSN[0].f2_4[0]"] = ssn3;
    fields["topmostSubform[0].Page2[0].f2-5[0]"] = student.student_name;
    fields["topmostSubform[0].Page2[0].StudentSSN[0].f2_6[0]"] = "";
    fields["topmostSubform[0].Page2[0].StudentSSN[0].f2_7[0]"] = "";
    fields["topmostSubform[0].Page2[0].StudentSSN[0].f2_8[0]"] = "";
    // Institution name (for AOTC or LLC depending on type)
    if (student.credit_type === "lifetime_learning") {
      fields["topmostSubform[0].Page2[0].Line22b[0].f2_20[0]"] = student.institution;
      fields["topmostSubform[0].Page2[0].Line22b[0].f2_21[0]"] = fmt(Math.round(student.tuition_paid));
      fields["topmostSubform[0].Page2[0].Line22b[0].f2_22[0]"] = fmt(Math.round(student.tuition_paid));
      fields["topmostSubform[0].Page2[0].Line22b[0].f2_30[0]"] = fmt(Math.round(student.tuition_paid * 0.2));
    } else {
      // AOTC
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_9[0]"] = student.institution;
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_10[0]"] = fmt(Math.round(student.tuition_paid));
      // Form 1098-T received?
      fields["topmostSubform[0].Page2[0].Line22a[0].c2_1[0]"] = student.form_1098t ?? false;
      fields["topmostSubform[0].Page2[0].Line22a[0].c2_1[1]"] = !(student.form_1098t ?? false);
      // Student enrolled at least half time?
      fields["topmostSubform[0].Page2[0].Line22a[0].c2_2[0]"] = true;
      fields["topmostSubform[0].Page2[0].Line22a[0].c2_2[1]"] = false;
      // Adjusted qualified expenses
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_11[0]"] = fmt(Math.round(student.tuition_paid));
      // AOTC calc lines
      const firstTier = Math.min(student.tuition_paid, 2000);
      const secondTier = Math.min(Math.max(student.tuition_paid - 2000, 0), 2000);
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_12[0]"] = fmt(Math.round(firstTier));
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_13[0]"] = "2000";
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_14[0]"] = fmt(Math.round(secondTier));
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_15[0]"] = fmt(Math.round(secondTier * 0.25));
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_16[0]"] = fmt(Math.round(firstTier + secondTier * 0.25));
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_17[0]"] = fmt(Math.round((firstTier + secondTier * 0.25) * aotcPhaseFactor));
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_18[0]"] = fmt(Math.round((firstTier + secondTier * 0.25) * aotcPhaseFactor));
      fields["topmostSubform[0].Page2[0].Line22a[0].f2_19[0]"] = fmt(Math.round((firstTier + secondTier * 0.25) * aotcPhaseFactor));
    }
  }

  return { formId: "f8863", fields };
};
