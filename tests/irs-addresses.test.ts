import { describe, it, expect } from 'vitest';
import { getIRSAddress, getIRSAddressForNR } from '../src/irs-addresses.js';

const HEADER = 'Department of the Treasury\nInternal Revenue Service\n';

describe('getIRSAddress', () => {
  it('routes CA to Fresno', () => {
    expect(getIRSAddress('CA')).toBe(`${HEADER}Fresno, CA 93888-0002`);
  });

  it('routes NY to Kansas City', () => {
    expect(getIRSAddress('NY')).toBe(`${HEADER}Kansas City, MO 64999-0002`);
  });

  it('routes TX to Austin', () => {
    expect(getIRSAddress('TX')).toBe(`${HEADER}Austin, TX 73301-0002`);
  });

  it('routes unknown state to Austin default', () => {
    expect(getIRSAddress('ZZ')).toBe(`${HEADER}Austin, TX 73301-0002`);
  });

  it('is case-insensitive for state codes', () => {
    expect(getIRSAddress('ca')).toBe(`${HEADER}Fresno, CA 93888-0002`);
  });
});

describe('getIRSAddressForNR', () => {
  it('always returns Austin with NRA ZIP 73301-0215', () => {
    expect(getIRSAddressForNR()).toBe(`${HEADER}Austin, TX 73301-0215`);
  });

  it('NRA ZIP differs from standard Austin ZIP', () => {
    expect(getIRSAddressForNR()).not.toBe(`${HEADER}Austin, TX 73301-0002`);
  });
});
