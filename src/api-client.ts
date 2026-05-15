import { loadCredentials } from "./config.js";
import { withRetry } from "./utils/retry.js";

interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

// Patterns we never want to echo back to Claude in error messages.
// External APIs sometimes mirror request fields in their error payloads
// (e.g., "Invalid SSN: 123-45-6789"). Scrub before propagating.
const PII_PATTERNS: Array<[RegExp, string]> = [
  [/\b\d{3}-\d{2}-\d{4}\b/g, "[REDACTED-SSN]"],
  [/\b\d{2}-\d{7}\b/g, "[REDACTED-EIN]"],
  [/\b\d{9,17}\b/g, "[REDACTED-NUMERIC]"], // routing/account/long IDs
  [/\b\d{4}-\d{2}-\d{2}\b/g, "[REDACTED-DATE]"],
];

function scrubPII(text: string): string {
  let out = text;
  for (const [pattern, replacement] of PII_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export class TaxApiClient {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    const creds = loadCredentials();
    this.apiKey = creds.apiKey;
    this.baseUrl = creds.apiBaseUrl.replace(/\/$/, "");
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<ApiResponse<T>> {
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
        // The response body may echo PII the API received. Read it for stderr
        // diagnostics only, never propagate it raw up the call stack — what
        // bubbles up flows into Claude's context.
        const rawBody = await res.text().catch(() => "");
        if (process.env.TAX_DEBUG === "1" && rawBody) {
          // Even with TAX_DEBUG, scrub before writing — stderr can still be
          // captured by surrounding hosts.
          console.error(
            `[tax-api] ${method} ${path} ${res.status}: ${scrubPII(rawBody).slice(0, 500)}`,
          );
        }
        throw new Error(
          `Tax API ${method} ${path} failed with HTTP ${res.status}. ` +
            `Response body suppressed (set TAX_DEBUG=1 to log a scrubbed copy to stderr).`,
        );
      }

      const data = (await res.json()) as T;
      return { ok: true, data };
    });
  }

  async generateForms(
    taxpayerData: unknown,
    taxYear: number,
  ): Promise<ApiResponse<{ forms: Array<{ name: string; path: string }> }>> {
    return this.request("POST", "/v1/forms/generate", {
      taxpayer: taxpayerData,
      tax_year: taxYear,
    });
  }

  async submitEfile(
    taxpayerData: unknown,
    taxYear: number,
  ): Promise<ApiResponse<{ confirmation_id: string; status: string }>> {
    return this.request("POST", "/v1/efile/submit", {
      taxpayer: taxpayerData,
      tax_year: taxYear,
    });
  }

  async checkEfileStatus(
    confirmationId: string,
  ): Promise<
    ApiResponse<{ status: string; details: string; rejection_code?: string }>
  > {
    return this.request("GET", `/v1/efile/status/${confirmationId}`);
  }
}

// Exported for tests.
export { scrubPII };
