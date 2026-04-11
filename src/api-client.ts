import { loadCredentials } from "./config.js";
import { withRetry } from "./utils/retry.js";

interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export class TaxApiClient {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    const creds = loadCredentials();
    this.apiKey = creds.apiKey;
    this.baseUrl = creds.apiBaseUrl.replace(/\/$/, "");
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
    return withRetry(async () => {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`API ${method} ${path} failed (${res.status}): ${text}`);
      }

      const data = (await res.json()) as T;
      return { ok: true, data };
    });
  }

  async generateForms(taxpayerData: unknown, taxYear: number): Promise<ApiResponse<{ forms: Array<{ name: string; path: string }> }>> {
    return this.request("POST", "/v1/forms/generate", { taxpayer: taxpayerData, tax_year: taxYear });
  }

  async submitEfile(taxpayerData: unknown, taxYear: number): Promise<ApiResponse<{ confirmation_id: string; status: string }>> {
    return this.request("POST", "/v1/efile/submit", { taxpayer: taxpayerData, tax_year: taxYear });
  }

  async checkEfileStatus(confirmationId: string): Promise<ApiResponse<{ status: string; details: string; rejection_code?: string }>> {
    return this.request("GET", `/v1/efile/status/${confirmationId}`);
  }
}
