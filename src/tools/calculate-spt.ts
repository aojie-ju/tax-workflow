import { loadTaxpayerData } from "../config.js";
import { calculateSPT } from "../nra/substantial-presence-test.js";

export function handleCalculateSPT() {
  const data = loadTaxpayerData();
  if (!data.us_presence_days) {
    return { error: "us_presence_days not set in taxpayer.json" };
  }
  return calculateSPT(data.us_presence_days, data.visa_type, data.exempt_individual?.years_in_us);
}
