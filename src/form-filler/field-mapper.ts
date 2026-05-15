import type { FormDefinition, FieldMapping, FormMapper } from "./types.js";
import type { TaxpayerData } from "../schema.js";
import type { TaxResult } from "../tax-calculator.js";
import type { StateTaxResult } from "../state-tax/types.js";
import type { NRATaxResult } from "../nra/types.js";

// Import all 24 form mappers
import { mapForm1040 } from "./forms/f1040.js";
import { mapForm1040NR } from "./forms/f1040nr.js";
import { mapForm1040V } from "./forms/f1040v.js";
import { mapForm1040X } from "./forms/f1040x.js";
import { mapForm4868 } from "./forms/f4868.js";
import { mapSchedule1 } from "./forms/schedule-1.js";
import { mapSchedule2 } from "./forms/schedule-2.js";
import { mapSchedule3 } from "./forms/schedule-3.js";
import { mapScheduleA } from "./forms/schedule-a.js";
import { mapScheduleB } from "./forms/schedule-b.js";
import { mapScheduleC } from "./forms/schedule-c.js";
import { mapScheduleD } from "./forms/schedule-d.js";
import { mapScheduleE } from "./forms/schedule-e.js";
import { mapScheduleEIC } from "./forms/schedule-eic.js";
import { mapScheduleSE } from "./forms/schedule-se.js";
import { mapForm8949 } from "./forms/f8949.js";
import { mapForm8889 } from "./forms/f8889.js";
import { mapForm8863 } from "./forms/f8863.js";
import { mapForm8812 } from "./forms/f8812.js";
import { mapForm8843 } from "./forms/f8843.js";
import { mapForm8833 } from "./forms/f8833.js";
import { mapForm843 } from "./forms/f843.js";
import { mapForm8316 } from "./forms/f8316.js";
import { mapIL1040 } from "./forms/il-1040.js";
import { mapCA540 } from "./forms/ca-540.js";
import { mapNYIT201 } from "./forms/ny-it201.js";

const MAPPERS: Record<string, FormMapper> = {
  f1040: mapForm1040,
  f1040nr: mapForm1040NR,
  f1040v: mapForm1040V,
  f1040x: mapForm1040X,
  f4868: mapForm4868,
  f1040s1: mapSchedule1,
  f1040s2: mapSchedule2,
  f1040s3: mapSchedule3,
  f1040sa: mapScheduleA,
  f1040sb: mapScheduleB,
  f1040sc: mapScheduleC,
  f1040sd: mapScheduleD,
  f1040se: mapScheduleE,
  f1040sei: mapScheduleEIC,
  f1040sse: mapScheduleSE,
  f8949: mapForm8949,
  f8889: mapForm8889,
  f8863: mapForm8863,
  f8812: mapForm8812,
  f8843: mapForm8843,
  f8833: mapForm8833,
  f843: mapForm843,
  f8316: mapForm8316,
  "il-1040": mapIL1040,
  "ca-540": mapCA540,
  "ny-it201": mapNYIT201,
};

export function mapFields(
  formDef: FormDefinition,
  data: TaxpayerData,
  federalResult: TaxResult,
  stateResults: StateTaxResult[],
  nraResult: NRATaxResult | null,
): FieldMapping {
  const mapper = MAPPERS[formDef.id];
  if (!mapper) return { formId: formDef.id, fields: {} };
  return mapper(data, federalResult, stateResults, nraResult);
}
