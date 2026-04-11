// src/nra/treaty-benefits.ts
import type { TreatyBenefit } from "./types.js";

const TREATIES: TreatyBenefit[] = [
  {
    country: "China",
    article: "Art 20",
    benefit_type: "student_scholarship",
    exempt_amount: 5000,
    description: "Students and apprentices from China exempt up to $5,000/yr under Article 20.",
  },
  {
    country: "India",
    article: "Art 21",
    benefit_type: "student_scholarship",
    exempt_amount: Infinity,
    description: "Students from India receive full exemption on scholarships under Article 21.",
  },
  {
    country: "South Korea",
    article: "Art 21",
    benefit_type: "student",
    exempt_amount: 2000,
    description: "Students from South Korea exempt up to $2,000/yr under Article 21.",
  },
  {
    country: "Japan",
    article: "Art 20",
    benefit_type: "student_scholarship",
    exempt_amount: Infinity,
    description: "Students from Japan receive full exemption on scholarships under Article 20.",
  },
  {
    country: "Canada",
    article: "Art XV",
    benefit_type: "employment",
    exempt_amount: 10000,
    description: "Employment income from Canada exempt up to $10,000 under Article XV.",
  },
  {
    country: "UK",
    article: "Art 20",
    benefit_type: "student_scholarship",
    exempt_amount: Infinity,
    description: "Students from the UK receive full exemption on scholarships under Article 20.",
  },
  {
    country: "Germany",
    article: "Art 20",
    benefit_type: "student_scholarship",
    exempt_amount: 9000,
    description: "Students from Germany exempt up to $9,000/yr under Article 20.",
  },
  {
    country: "France",
    article: "Art 21",
    benefit_type: "student_scholarship",
    exempt_amount: Infinity,
    description: "Students from France receive full exemption on scholarships under Article 21.",
  },
  {
    country: "Mexico",
    article: "Art XIII",
    benefit_type: "scholarship",
    exempt_amount: Infinity,
    description: "Scholarship income from Mexico fully exempt under Article XIII.",
  },
  {
    country: "Brazil",
    article: "Art XI",
    benefit_type: "scholarship",
    exempt_amount: Infinity,
    description: "Scholarship income from Brazil fully exempt under Article XI.",
  },
];

export function getTreatyBenefits(country: string): TreatyBenefit[] {
  const normalized = country.toLowerCase();
  return TREATIES.filter((t) => t.country.toLowerCase() === normalized);
}

export function applyTreatyExemption(
  income: number,
  treaty: { exempt_amount?: number }
): number {
  const exempt = treaty.exempt_amount ?? 0;
  return Math.min(income, exempt);
}
