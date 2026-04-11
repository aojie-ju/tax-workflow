import { TaxApiClient } from "../api-client.js";

export async function handleCheckEfileStatus(confirmationId: string) {
  const client = new TaxApiClient();
  const response = await client.checkEfileStatus(confirmationId);

  if (!response.ok || !response.data) {
    return { error: response.error ?? "Status check failed", status: "error" };
  }

  return {
    confirmation_id: confirmationId,
    status: response.data.status,
    details: response.data.details,
    rejection_code: response.data.rejection_code ?? null,
  };
}
