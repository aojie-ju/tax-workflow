/**
 * IRS mailing addresses for Form 1040 (no payment enclosed).
 * Source: IRS Where to File - Paper Returns by State
 */

const HEADER = 'Department of the Treasury\nInternal Revenue Service\n';

const FRESNO = 'Fresno, CA 93888-0002';
const KANSAS_CITY = 'Kansas City, MO 64999-0002';
const AUSTIN = 'Austin, TX 73301-0002';
const AUSTIN_NRA = 'Austin, TX 73301-0215';

const STATE_TO_CITY: Record<string, string> = {
  // Fresno, CA
  AL: FRESNO, AK: FRESNO, AZ: FRESNO, CA: FRESNO, CO: FRESNO,
  HI: FRESNO, ID: FRESNO, NV: FRESNO, NM: FRESNO, OR: FRESNO,
  UT: FRESNO, WA: FRESNO, WY: FRESNO,

  // Kansas City, MO
  CT: KANSAS_CITY, DE: KANSAS_CITY, DC: KANSAS_CITY, IL: KANSAS_CITY,
  IN: KANSAS_CITY, IA: KANSAS_CITY, KS: KANSAS_CITY, KY: KANSAS_CITY,
  MA: KANSAS_CITY, ME: KANSAS_CITY, MD: KANSAS_CITY, MI: KANSAS_CITY,
  MN: KANSAS_CITY, MO: KANSAS_CITY, MT: KANSAS_CITY, NE: KANSAS_CITY,
  NH: KANSAS_CITY, NJ: KANSAS_CITY, NY: KANSAS_CITY, NC: KANSAS_CITY,
  ND: KANSAS_CITY, OH: KANSAS_CITY, PA: KANSAS_CITY, RI: KANSAS_CITY,
  SC: KANSAS_CITY, SD: KANSAS_CITY, TN: KANSAS_CITY, VT: KANSAS_CITY,
  VA: KANSAS_CITY, WV: KANSAS_CITY, WI: KANSAS_CITY,

  // Austin, TX
  AR: AUSTIN, FL: AUSTIN, GA: AUSTIN, LA: AUSTIN,
  MS: AUSTIN, OK: AUSTIN, TX: AUSTIN,
};

/**
 * Returns the IRS mailing address for Form 1040 (no payment) for a given US state code.
 * Falls back to Austin, TX for unknown state codes.
 */
export function getIRSAddress(stateCode: string): string {
  const city = STATE_TO_CITY[stateCode.toUpperCase()] ?? AUSTIN;
  return `${HEADER}${city}`;
}

/**
 * Returns the IRS mailing address for nonresident alien (NRA) filers.
 * NRA filers always send to Austin, TX with ZIP 73301-0215.
 */
export function getIRSAddressForNR(): string {
  return `${HEADER}${AUSTIN_NRA}`;
}
