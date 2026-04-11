import { loadTaxpayerData } from "../config.js";
import { TaxApiClient } from "../api-client.js";
import { loadStatus, saveStatus } from "../utils/status.js";

export async function handleSubmitEfile() {
  const data = loadTaxpayerData();
  const client = new TaxApiClient();
  const response = await client.submitEfile(data, data.tax_year);

  if (!response.ok || !response.data) {
    return { error: response.error ?? "E-file submission failed", status: "error" };
  }

  const status = loadStatus(data.tax_year);
  status.efile_confirmation_id = response.data.confirmation_id;
  status.efile_status = response.data.status;
  status.phases_completed.push("efile_submitted");
  saveStatus(status);

  return {
    confirmation_id: response.data.confirmation_id,
    status: response.data.status,
    message: `Return submitted. Confirmation ID: ${response.data.confirmation_id}. Check status in 24-48 hours.`,
  };
}
