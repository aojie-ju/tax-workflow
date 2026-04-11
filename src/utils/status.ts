import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { resolve } from "path";
import { getTaxDir } from "../config.js";

export interface WorkflowStatus {
  tax_year: number;
  phases_completed: string[];
  current_phase: string | null;
  last_updated: string;
  forms_generated: string[];
  efile_confirmation_id: string | null;
  efile_status: string | null;
}

function statusPath(taxYear: number): string {
  return resolve(getTaxDir(), "returns", String(taxYear), "status.json");
}

export function loadStatus(taxYear: number): WorkflowStatus {
  const path = statusPath(taxYear);
  if (!existsSync(path)) {
    return {
      tax_year: taxYear,
      phases_completed: [],
      current_phase: null,
      last_updated: new Date().toISOString(),
      forms_generated: [],
      efile_confirmation_id: null,
      efile_status: null,
    };
  }
  return JSON.parse(readFileSync(path, "utf-8"));
}

export function saveStatus(status: WorkflowStatus): void {
  const dir = resolve(getTaxDir(), "returns", String(status.tax_year));
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  status.last_updated = new Date().toISOString();
  writeFileSync(statusPath(status.tax_year), JSON.stringify(status, null, 2));
}
