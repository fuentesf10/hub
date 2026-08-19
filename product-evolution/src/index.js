import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { LocalGitProvider } from "./providers/local-git-provider.js";
import { FileImportProvider } from "./providers/file-import-provider.js";
import { resolveFromRoot } from "./config.js";

export async function scanProductHistory(config) {
  const provider = new LocalGitProvider(config);
  return provider.extract();
}

export async function importProductHistory(config) {
  const provider = new FileImportProvider(config);
  return provider.importPath ? provider.extract() : provider.extract();
}

export function writeProductHistory(data, outputPath) {
  const abs = resolveFromRoot(outputPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, JSON.stringify(data, null, 2), "utf8");
  return abs;
}

export function buildScanReport(data, outputPath) {
  const repo = data.repository?.name || "Unknown";
  const period = data.summary?.period;
  const periodStr = period?.start && period?.end
    ? `${period.start.slice(0, 10)} → ${period.end.slice(0, 10)}`
    : "[unknown]";

  return [
    "",
    "PRODUCT HISTORY SCAN COMPLETED",
    "",
    `Repository:\n${repo}`,
    "",
    `Period:\n${periodStr}`,
    "",
    `Commits:\n${data.summary?.totalCommits ?? 0}`,
    "",
    `Contributors:\n${data.repository?.totalContributors ?? 0}`,
    "",
    `Tags:\n${data.tags?.length ?? 0}`,
    "",
    `Activity months:\n${data.summary?.activityByMonth?.length ?? 0}`,
    "",
    `Initial clusters:\n${data.clusters?.length ?? 0}`,
    "",
    `Possible product events:\n${data.suggestedEvents?.length ?? 0}`,
    "",
    `Possible capabilities:\n${data.capabilities?.suggested?.length ?? 0}`,
    "",
    `Output:\n${outputPath}`,
    ""
  ].join("\n");
}

export function getProvider(type, config) {
  switch (type) {
    case "local-git":
      return new LocalGitProvider(config);
    case "file-import":
      return new FileImportProvider(config);
    default:
      throw new Error(`Unknown provider: ${type}`);
  }
}
