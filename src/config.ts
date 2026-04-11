// src/config.ts
import { readFileSync, statSync } from "fs";
import { resolve } from "path";
import { homedir } from "os";
import { config as loadEnv } from "dotenv";
import { taxpayerSchema, type TaxpayerData } from "./schema.js";

const TAX_DIR = resolve(homedir(), ".tax-workflow");
const TAXPAYER_PATH = resolve(TAX_DIR, "taxpayer.json");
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

export function loadTaxpayerData(): TaxpayerData {
  checkFilePermissions(TAXPAYER_PATH);
  const raw = readFileSync(TAXPAYER_PATH, "utf-8");
  const parsed = JSON.parse(raw);
  const result = taxpayerSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`taxpayer.json validation failed:\n${issues}`);
  }
  return result.data;
}

export function getTaxDir(): string {
  return TAX_DIR;
}

export function getReturnsDir(taxYear: number): string {
  return resolve(TAX_DIR, "returns", String(taxYear));
}
