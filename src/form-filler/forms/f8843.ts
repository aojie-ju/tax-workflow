import type { FormMapper } from "../types.js";

export const mapForm8843: FormMapper = (data) => {
  const ei = data.exempt_individual;
  const days = data.us_presence_days;

  // Exempt individual type checkboxes:
  // c1_1[0] = student, c1_1[1] = teacher/researcher (scholar/trainee)
  const isStudent = ei?.type === "student";
  const isScholarOrTrainee = ei?.type === "scholar" || ei?.type === "trainee";

  return {
    formId: "f8843",
    fields: {
      // ── Personal information ───────────────────────────────────────────────
      // f1_01 = first name, f1_02 = last name
      "topmostSubform[0].Page1[0].f1_01[0]": data.first_name,
      "topmostSubform[0].Page1[0].f1_02[0]": data.last_name,
      // f1_03 = SSN
      "topmostSubform[0].Page1[0].f1_03[0]": data.ssn,
      // f1_04 = visa type
      "topmostSubform[0].Page1[0].f1_04[0]": ei?.visa_type ?? data.visa_type ?? "",
      // f1_05 = country of tax residence
      "topmostSubform[0].Page1[0].f1_05[0]": data.country_of_tax_residence ?? "",

      // ── Exempt individual type ─────────────────────────────────────────────
      // c1_1[0] = student (Part II), c1_1[1] = teacher/researcher (Part III)
      "topmostSubform[0].Page1[0].c1_1[0]": isStudent,
      "topmostSubform[0].Page1[0].c1_1[1]": isScholarOrTrainee,

      // ── Part II / Part III fields ──────────────────────────────────────────
      // f1_06 = institution name
      "topmostSubform[0].Page1[0].f1_06[0]": ei?.institution ?? "",
      // f1_07 = institution address (city/state placeholder)
      "topmostSubform[0].Page1[0].f1_07[0]": data.address.city + ", " + data.address.state,
      // f1_08 = program director name
      "topmostSubform[0].Page1[0].f1_08[0]": ei?.program_director ?? "",
      // f1_09 = years in US
      "topmostSubform[0].Page1[0].f1_09[0]": ei?.years_in_us?.toString() ?? "",

      // ── Days present in the US ─────────────────────────────────────────────
      // f1_20 = days current year
      "topmostSubform[0].Page1[0].f1_20[0]": days?.current_year?.toString() ?? "",
      // f1_21 = days prior year 1
      "topmostSubform[0].Page1[0].f1_21[0]": days?.prior_year_1?.toString() ?? "",
      // f1_22 = days prior year 2
      "topmostSubform[0].Page1[0].f1_22[0]": days?.prior_year_2?.toString() ?? "",

      // ── Part I checkboxes: type of exempt individual ───────────────────────
      // c1_2[0] = student visa (F/J/M/Q), c1_2[1] = teacher/researcher
      "topmostSubform[0].Page1[0].c1_2[0]": isStudent,
      "topmostSubform[0].Page1[0].c1_2[1]": isScholarOrTrainee,
      // c1_3[0] = professional athlete, c1_3[1] = foreign govt employee
      "topmostSubform[0].Page1[0].c1_3[0]": false,
      "topmostSubform[0].Page1[0].c1_3[1]": false,
    },
  };
};
