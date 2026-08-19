#!/usr/bin/env node
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig, resolveFromRoot } from "./config.js";
import { scanProductHistory, importProductHistory, writeProductHistory, buildScanReport } from "./index.js";

const args = process.argv.slice(2);
const command = args[0] || "scan";

function getArg(name) {
  const idx = args.indexOf(name);
  if (idx === -1) return null;
  return args[idx + 1] || null;
}

async function main() {
  const configPath = getArg("--config");
  const config = loadConfig(configPath ? resolve(configPath) : null);

  if (command === "scan") {
    const repoArg = getArg("--repo");
    if (repoArg) config.repositoryPath = repoArg;

    if (!config.repositoryPath) {
      console.error("Erro: configure repositoryPath em config/product-history.config.json ou use --repo <path>");
      process.exit(1);
    }

    console.log(`Scanning local Git repository...\n${config.repositoryPath}`);

    const data = await scanProductHistory(config);
    const outputPath = writeProductHistory(data, config.outputPath);
    console.log(buildScanReport(data, outputPath));
    return;
  }

  if (command === "import") {
    const fileArg = getArg("--file");
    config.importPath = fileArg || resolveFromRoot(config.outputPath);

    if (!existsSync(config.importPath)) {
      console.error(`Arquivo não encontrado: ${config.importPath}`);
      process.exit(1);
    }

    console.log(`Importing product history file...\n${config.importPath}`);
    const data = await importProductHistory(config);
    const outputPath = writeProductHistory(data, config.outputPath);
    console.log(`\nImport completed.\nOutput:\n${outputPath}\n`);
    return;
  }

  if (command === "overview") {
    const overviewPath = resolveFromRoot("product-evolution/history-overview.html");
    console.log(`Open in browser:\n${overviewPath}`);
    console.log("\nEnsure product-history.json exists (run product-history:scan first).");
    return;
  }

  console.log(`Usage:
  npm run product-history:scan [-- --repo <path>] [-- --config <path>]
  npm run product-history:import [-- --file <path>]
  npm run product-history:overview`);
}

main().catch((err) => {
  console.error("\nProduct History scan failed:");
  console.error(err.message);
  if (err.details) console.error(err.details);
  process.exit(1);
});
