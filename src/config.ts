// src/config.ts
import { readFileSync, statSync, existsSync } from "fs";
import { resolve } from "path";
import { homedir } from "os";
import { config as loadEnv } from "dotenv";
import { taxpayerSchema, type TaxpayerData } from "./schema.js";

const TAX_DIR = resolve(homedir(), ".tax-workflow");
const TAXPAYER_PATH = resolve(TAX_DIR, "taxpayer.json");
const TAXPAYER_PRIVATE_PATH = resolve(TAX_DIR, "taxpayer-private.json");
const CREDENTIALS_PATH = resolve(TAX_DIR, "credentials.env");

function checkFilePermissions(filePath: string): void {
  const stats = statSync(filePath);
  const mode = stats.mode & 0o777;
  if (mode & 0o077) {
    console.error(
      `WARNING: ${filePath} is accessible by other users (mode ${mode.toString(8)}). Run: chmod 600 ${filePath}`
    );
  }
}

export function loadCredentials(): { apiKey: string; apiBaseUrl: string; efin?: string } {
  checkFilePermissions(CREDENTIALS_PATH);
  const env = loadEnv({ path: CREDENTIALS_PATH });
  if (env.error) throw new Error(`Failed to load ${CREDENTIALS_PATH}: ${env.error.message}`);

  const apiKey = process.env.TAX_API_KEY;
  const apiBaseUrl = process.env.TAX_API_BASE_URL;
  if (!apiKey) throw new Error("TAX_API_KEY not set in credentials.env");
  if (!apiBaseUrl) throw new Error("TAX_API_BASE_URL not set in credentials.env");

  return { apiKey, apiBaseUrl, efin: process.env.TAX_EFIN };
}

/**
 * Loads taxpayer data by merging public (taxpayer.json) and private (taxpayer-private.json) files.
 * Private file contains sensitive data (SSN, DOB, address, bank account, prior year AGI).
 * Public file contains everything else (income, deductions, credits, filing status).
 * Claude only sees data through MCP tools (sanitized). The private file is never exposed to Claude.
 */
export function loadTaxpayerData(): TaxpayerData {
  checkFilePermissions(TAXPAYER_PATH);
  const publicRaw = readFileSync(TAXPAYER_PATH, "utf-8");
  const publicData = JSON.parse(publicRaw);

  // Merge private data if it exists
  let merged = { ...publicData };
  if (existsSync(TAXPAYER_PRIVATE_PATH)) {
    checkFilePermissions(TAXPAYER_PRIVATE_PATH);
    const privateRaw = readFileSync(TAXPAYER_PRIVATE_PATH, "utf-8");
    const privateData = JSON.parse(privateRaw);

    // Private fields override/merge into public
    merged = {
      ...merged,
      ...privateData,
      // Deep merge address: private address takes precedence, but keep state from public if needed
      address: privateData.address ?? merged.address,
    };

    // Remove instruction fields
    delete merged._instructions;
  }

  const result = taxpayerSchema.safeParse(merged);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`taxpayer.json validation failed:\n${issues}`);
  }
  return result.data;
}

export function loadCredentialsOptional(): { apiKey: string; apiBaseUrl: string; efin?: string } | null {
  try {
    return loadCredentials();
  } catch {
    return null;
  }
}

export function getTaxDir(): string {
  return TAX_DIR;
}

export function getReturnsDir(taxYear: number): string {
  return resolve(TAX_DIR, "returns", String(taxYear));
}
