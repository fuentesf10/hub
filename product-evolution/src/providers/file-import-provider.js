import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { HistoryProvider } from "./history-provider.js";
import { SCHEMA_VERSION } from "../schema/version.js";

export class FileImportProvider extends HistoryProvider {
  constructor(config) {
    super(config);
    this.filePath = resolve(config.importPath || config.outputPath || "");
  }

  getMetadata() {
    return {
      sourceType: "file-import",
      extractedAt: new Date().toISOString(),
      importPath: this.filePath,
      provider: "FileImportProvider",
      scanMode: "import"
    };
  }

  async validate() {
    const errors = [];
    const warnings = [];

    if (!this.filePath) {
      errors.push("Caminho do arquivo não informado. Use --file ou importPath na config.");
    } else if (!existsSync(this.filePath)) {
      errors.push(`Arquivo não encontrado: ${this.filePath}`);
    } else {
      try {
        const data = JSON.parse(readFileSync(this.filePath, "utf8"));
        if (!data.schemaVersion) {
          warnings.push("schemaVersion ausente — arquivo pode ser de versão anterior");
        }
        if (!Array.isArray(data.commits)) {
          errors.push("Arquivo inválido: commits[] ausente");
        }
      } catch (err) {
        errors.push(`JSON inválido: ${err.message}`);
      }
    }

    return { ok: errors.length === 0, errors, warnings };
  }

  async extract() {
    const validation = await this.validate();
    if (!validation.ok) {
      throw new Error(validation.errors.join("; "));
    }

    const data = JSON.parse(readFileSync(this.filePath, "utf8"));
    data.sourceMetadata = {
      ...data.sourceMetadata,
      ...this.getMetadata(),
      previousSource: data.sourceMetadata?.sourceType || null
    };

    if (!data.schemaVersion) data.schemaVersion = SCHEMA_VERSION;
    return data;
  }
}
