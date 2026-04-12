import type { FormMapper } from "../types.js";

export const mapScheduleEIC: FormMapper = (data) => {
  // Schedule EIC: Earned Income Credit
  // topmostSubform[0].Page1[0].f1_01[0] = taxpayer name
  // topmostSubform[0].Page1[0].f1_02[0] = SSN
  // Child 1 (f1_03..f1_08):
  //   f1_03 = child 1 first name
  //   f1_04 = child 1 last name
  //   f1_05 = child 1 SSN
  //   f1_06 = child 1 year of birth
  //   f1_07 = child 1 months lived in US
  //   f1_08 = child 1 relationship
  // Child 2 (f1_09..f1_16 inside Year1_ReadOrder and Year2_ReadOrder):
  //   f1_09..f1_12 = child 2 info (inside Year1_ReadOrder)
  // Child 3 (f1_13..f1_16 inside Year2_ReadOrder):
  //   f1_13..f1_16 = child 3 info
  // f1_17..f1_20 = further qualifying info
  // f1_21..f1_26 = additional lines
  // Checkboxes: c1_1..c1_6 = various yes/no questions per child

  const qualifyingChildren = data.dependents.filter(
    (d) => d.qualifying_child === true,
  );

  const fields: Record<string, string | boolean | number> = {
    "topmostSubform[0].Page1[0].f1_01[0]": `${data.first_name} ${data.last_name}`,
    "topmostSubform[0].Page1[0].f1_02[0]": data.ssn,
  };

  // Child 1
  if (qualifyingChildren[0]) {
    const child = qualifyingChildren[0];
    const dob = child.date_of_birth;
    const birthYear = dob.split("-")[0];
    fields["topmostSubform[0].Page1[0].f1_03[0]"] = child.first_name;
    fields["topmostSubform[0].Page1[0].f1_04[0]"] = child.last_name;
    fields["topmostSubform[0].Page1[0].f1_05[0]"] = child.ssn ?? "";
    fields["topmostSubform[0].Page1[0].f1_06[0]"] = birthYear;
    fields["topmostSubform[0].Page1[0].f1_07[0]"] = String(child.months_in_home ?? 12);
    fields["topmostSubform[0].Page1[0].f1_08[0]"] = child.relationship;
    // Child lives with taxpayer - yes
    fields["topmostSubform[0].Page1[0].Line4a_Child1_ReadOrder[0].Yes_ReadOrder[0].c1_1[0]"] = true;
    fields["topmostSubform[0].Page1[0].Line4a_Child1_ReadOrder[0].c1_1[0]"] = false;
    fields["topmostSubform[0].Page1[0].Line4b_Child1_ReadOrder[0].Yes_ReadOrder[0].c1_4[0]"] = false;
    fields["topmostSubform[0].Page1[0].Line4b_Child1_ReadOrder[0].c1_4[0]"] = false;
  }

  // Child 2
  if (qualifyingChildren[1]) {
    const child = qualifyingChildren[1];
    const birthYear = child.date_of_birth.split("-")[0];
    fields["topmostSubform[0].Page1[0].Year1_ReadOrder[0].f1_09[0]"] = child.first_name;
    fields["topmostSubform[0].Page1[0].Year1_ReadOrder[0].f1_10[0]"] = child.last_name;
    fields["topmostSubform[0].Page1[0].Year1_ReadOrder[0].f1_11[0]"] = child.ssn ?? "";
    fields["topmostSubform[0].Page1[0].Year1_ReadOrder[0].f1_12[0]"] = birthYear;
    fields["topmostSubform[0].Page1[0].Line4a_Child2_ReadOrder[0].Yes_ReadOrder[0].c1_2[0]"] = true;
    fields["topmostSubform[0].Page1[0].Line4a_Child2_ReadOrder[0].c1_2[0]"] = false;
    fields["topmostSubform[0].Page1[0].Line4b_Child2_ReadOrder[0].Yes_ReadOrder[0].c1_5[0]"] = false;
    fields["topmostSubform[0].Page1[0].Line4b_Child2_ReadOrder[0].c1_5[0]"] = false;
  }

  // Child 3
  if (qualifyingChildren[2]) {
    const child = qualifyingChildren[2];
    const birthYear = child.date_of_birth.split("-")[0];
    fields["topmostSubform[0].Page1[0].Year2_ReadOrder[0].f1_13[0]"] = child.first_name;
    fields["topmostSubform[0].Page1[0].Year2_ReadOrder[0].f1_14[0]"] = child.last_name;
    fields["topmostSubform[0].Page1[0].Year2_ReadOrder[0].f1_15[0]"] = child.ssn ?? "";
    fields["topmostSubform[0].Page1[0].Year2_ReadOrder[0].f1_16[0]"] = birthYear;
    fields["topmostSubform[0].Page1[0].Line4a_Child3_Yes_ReadOrder[0].c1_3[0]"] = true;
    fields["topmostSubform[0].Page1[0].c1_3[0]"] = false;
    fields["topmostSubform[0].Page1[0].Line4b_Child3_Yes_ReadOrder[0].c1_6[0]"] = false;
    fields["topmostSubform[0].Page1[0].c1_6[0]"] = false;
  }

  return { formId: "f1040sei", fields };
};
