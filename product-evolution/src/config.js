import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");

const DEFAULT_CONFIG = {
  repositoryPath: null,
  outputPath: "data/product-evolution/product-history.json",
  scanMode: "full",
  since: null,
  until: null,
  maxCommits: null,
  privacy: {
    maskEmails: true,
    excludeCommitBodies: false
  },
  ignorePatterns: [],
  clustering: {
    minCommitsForCluster: 2,
    timeWindowDays: 14,
    minCommitsForSuggestion: 3
  }
};

export function loadConfig(configPath) {
  const path = configPath || resolve(ROOT, "config/product-history.config.json");
  if (!existsSync(path)) {
    return { ...DEFAULT_CONFIG, _configPath: path };
  }
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    privacy: { ...DEFAULT_CONFIG.privacy, ...(raw.privacy || {}) },
    clustering: { ...DEFAULT_CONFIG.clustering, ...(raw.clustering || {}) },
    _configPath: path
  };
}

export function resolveFromRoot(relativePath) {
  return resolve(ROOT, relativePath);
}

export { ROOT };
