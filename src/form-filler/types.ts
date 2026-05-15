import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult } from "../state-tax/types.js";
import type { NRATaxResult } from "../nra/types.js";

export interface FormDefinition {
  id: string;
  name: string;
  filename: string;
  url: string;
  bundledPath: string;
  requiresMailing: boolean;
}

export interface FieldMapping {
  formId: string;
  fields: Record<string, string | boolean | number>;
}

export type FormMapper = (
  data: TaxpayerData,
  federalResult: TaxResult,
  stateResults: StateTaxResult[],
  nraResult: NRATaxResult | null,
) => FieldMapping;

export interface FormFillerResult {
  forms: Array<{ name: string; path: string }>;
  mailRequiredForms: string[];
  warnings: string[];
}

const IRS_BASE = "https://www.irs.gov/pub/irs-pdf/";

export const FORM_REGISTRY: Record<string, FormDefinition> = {
  f1040: {
    id: "f1040",
    name: "Form 1040",
    filename: "f1040.pdf",
    url: `${IRS_BASE}f1040.pdf`,
    bundledPath: "forms/f1040.pdf",
    requiresMailing: false,
  },
  f1040nr: {
    id: "f1040nr",
    name: "Form 1040-NR",
    filename: "f1040nr.pdf",
    url: `${IRS_BASE}f1040nr.pdf`,
    bundledPath: "forms/f1040nr.pdf",
    requiresMailing: false,
  },
  f1040v: {
    id: "f1040v",
    name: "Form 1040-V",
    filename: "f1040v.pdf",
    url: `${IRS_BASE}f1040v.pdf`,
    bundledPath: "forms/f1040v.pdf",
    requiresMailing: true,
  },
  f1040x: {
    id: "f1040x",
    name: "Form 1040-X",
    filename: "f1040x.pdf",
    url: `${IRS_BASE}f1040x.pdf`,
    bundledPath: "forms/f1040x.pdf",
    requiresMailing: false,
  },
  f4868: {
    id: "f4868",
    name: "Form 4868",
    filename: "f4868.pdf",
    url: `${IRS_BASE}f4868.pdf`,
    bundledPath: "forms/f4868.pdf",
    requiresMailing: false,
  },
  f1040s1: {
    id: "f1040s1",
    name: "Schedule 1 (Form 1040)",
    filename: "f1040s1.pdf",
    url: `${IRS_BASE}f1040s1.pdf`,
    bundledPath: "forms/f1040s1.pdf",
    requiresMailing: false,
  },
  f1040s2: {
    id: "f1040s2",
    name: "Schedule 2 (Form 1040)",
    filename: "f1040s2.pdf",
    url: `${IRS_BASE}f1040s2.pdf`,
    bundledPath: "forms/f1040s2.pdf",
    requiresMailing: false,
  },
  f1040s3: {
    id: "f1040s3",
    name: "Schedule 3 (Form 1040)",
    filename: "f1040s3.pdf",
    url: `${IRS_BASE}f1040s3.pdf`,
    bundledPath: "forms/f1040s3.pdf",
    requiresMailing: false,
  },
  f1040sa: {
    id: "f1040sa",
    name: "Schedule A (Form 1040)",
    filename: "f1040sa.pdf",
    url: `${IRS_BASE}f1040sa.pdf`,
    bundledPath: "forms/f1040sa.pdf",
    requiresMailing: false,
  },
  f1040sb: {
    id: "f1040sb",
    name: "Schedule B (Form 1040)",
    filename: "f1040sb.pdf",
    url: `${IRS_BASE}f1040sb.pdf`,
    bundledPath: "forms/f1040sb.pdf",
    requiresMailing: false,
  },
  f1040sc: {
    id: "f1040sc",
    name: "Schedule C (Form 1040)",
    filename: "f1040sc.pdf",
    url: `${IRS_BASE}f1040sc.pdf`,
    bundledPath: "forms/f1040sc.pdf",
    requiresMailing: false,
  },
  f1040sd: {
    id: "f1040sd",
    name: "Schedule D (Form 1040)",
    filename: "f1040sd.pdf",
    url: `${IRS_BASE}f1040sd.pdf`,
    bundledPath: "forms/f1040sd.pdf",
    requiresMailing: false,
  },
  f1040se: {
    id: "f1040se",
    name: "Schedule E (Form 1040)",
    filename: "f1040se.pdf",
    url: `${IRS_BASE}f1040se.pdf`,
    bundledPath: "forms/f1040se.pdf",
    requiresMailing: false,
  },
  f1040sei: {
    id: "f1040sei",
    name: "Schedule EIC (Form 1040)",
    filename: "f1040sei.pdf",
    url: `${IRS_BASE}f1040sei.pdf`,
    bundledPath: "forms/f1040sei.pdf",
    requiresMailing: false,
  },
  f1040sse: {
    id: "f1040sse",
    name: "Schedule SE (Form 1040)",
    filename: "f1040sse.pdf",
    url: `${IRS_BASE}f1040sse.pdf`,
    bundledPath: "forms/f1040sse.pdf",
    requiresMailing: false,
  },
  f8949: {
    id: "f8949",
    name: "Form 8949",
    filename: "f8949.pdf",
    url: `${IRS_BASE}f8949.pdf`,
    bundledPath: "forms/f8949.pdf",
    requiresMailing: false,
  },
  f8889: {
    id: "f8889",
    name: "Form 8889",
    filename: "f8889.pdf",
    url: `${IRS_BASE}f8889.pdf`,
    bundledPath: "forms/f8889.pdf",
    requiresMailing: false,
  },
  f8863: {
    id: "f8863",
    name: "Form 8863",
    filename: "f8863.pdf",
    url: `${IRS_BASE}f8863.pdf`,
    bundledPath: "forms/f8863.pdf",
    requiresMailing: false,
  },
  f8812: {
    id: "f8812",
    name: "Form 8812",
    filename: "f8812.pdf",
    url: `${IRS_BASE}f8812.pdf`,
    bundledPath: "forms/f8812.pdf",
    requiresMailing: false,
  },
  f8843: {
    id: "f8843",
    name: "Form 8843",
    filename: "f8843.pdf",
    url: `${IRS_BASE}f8843.pdf`,
    bundledPath: "forms/f8843.pdf",
    requiresMailing: true,
  },
  f8833: {
    id: "f8833",
    name: "Form 8833",
    filename: "f8833.pdf",
    url: `${IRS_BASE}f8833.pdf`,
    bundledPath: "forms/f8833.pdf",
    requiresMailing: false,
  },
  fw7: {
    id: "fw7",
    name: "Form W-7 (ITIN Application)",
    filename: "fw7.pdf",
    url: `${IRS_BASE}fw7.pdf`,
    bundledPath: "forms/fw7.pdf",
    requiresMailing: true,
  },
  f843: {
    id: "f843",
    name: "Form 843 (Claim for Refund and Request for Abatement)",
    filename: "f843.pdf",
    url: `${IRS_BASE}f843.pdf`,
    bundledPath: "forms/f843.pdf",
    requiresMailing: true,
  },
  f8316: {
    id: "f8316",
    name: "Form 8316 (FICA Refund Statement)",
    filename: "f8316.pdf",
    url: `${IRS_BASE}f8316.pdf`,
    bundledPath: "forms/f8316.pdf",
    requiresMailing: true,
  },
  "il-1040": {
    id: "il-1040",
    name: "Illinois Form IL-1040",
    filename: "il-1040.pdf",
    url: "https://tax.illinois.gov/content/dam/soi/en/web/tax/forms/incometax/documents/currentyear/individual/il-1040.pdf",
    bundledPath: "forms/il-1040.pdf",
    requiresMailing: false,
  },
  "ca-540": {
    id: "ca-540",
    name: "California Form 540",
    filename: "ca-540.pdf",
    url: "https://www.ftb.ca.gov/forms/2025/2025-540.pdf",
    bundledPath: "forms/ca-540.pdf",
    requiresMailing: false,
  },
  "ny-it201": {
    id: "ny-it201",
    name: "New York Form IT-201",
    filename: "ny-it201.pdf",
    url: "https://www.tax.ny.gov/pdf/current_forms/it/it201_fill_in.pdf",
    bundledPath: "forms/ny-it201.pdf",
    requiresMailing: false,
  },
};
