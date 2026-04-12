import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "fs";
import { homedir } from "os";
import { join, dirname } from "path";
import type { FormDefinition } from "./types.js";

const CACHE_DIR = join(homedir(), ".tax-workflow", "pdf-cache");

export function getCachePath(filename: string): string {
  return join(CACHE_DIR, filename);
}

export async function getPdfBuffer(formDef: FormDefinition): Promise<Buffer> {
  // 1) Try cache
  const cachePath = getCachePath(formDef.filename);
  if (existsSync(cachePath)) {
    return readFileSync(cachePath);
  }

  // 2) Try downloading from URL
  try {
    const response = await fetch(formDef.url);
    if (response.ok) {
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      // Save to cache
      mkdirSync(CACHE_DIR, { recursive: true });
      writeFileSync(cachePath, buffer);
      return buffer;
    }
  } catch {
    // fall through to bundled fallback
  }

  // 3) Bundled fallback
  const bundledPath = join(dirname(new URL(import.meta.url).pathname), "..", "..", formDef.bundledPath);
  if (existsSync(bundledPath)) {
    return readFileSync(bundledPath);
  }

  throw new Error(
    `Could not obtain PDF for form "${formDef.id}": not in cache, download failed, and no bundled fallback found at ${bundledPath}`,
  );
}

export function clearCache(): void {
  if (existsSync(CACHE_DIR)) {
    rmSync(CACHE_DIR, { recursive: true, force: true });
  }
}
