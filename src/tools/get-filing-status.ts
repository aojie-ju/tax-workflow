import { loadTaxpayerData } from "../config.js";

export function handleGetFilingStatus() {
  const data = loadTaxpayerData();
  return {
    tax_year: data.tax_year,
    filing_status: data.filing_status,
    first_name: data.first_name,
    dependents_count: data.dependents.length,
    state: data.address.state,
    city: data.address.city,
    states_filed: data.states_filed,
    residency_type: data.residency_type ?? "citizen",
    visa_type: data.visa_type ?? null,
    treaty_country: data.treaty?.country ?? null,
  };
}
