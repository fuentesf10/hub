import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { HistoryProvider } from "./history-provider.js";
import { isGitRepository } from "../git/git-runner.js";
import { extractRepositoryMeta, extractCommits, enrichCommitBodies } from "../git/extract.js";
import { runPipeline } from "../pipeline/index.js";

export class LocalGitProvider extends HistoryProvider {
  constructor(config) {
    super(config);
    this.repoPath = resolve(config.repositoryPath || "");
  }

  getMetadata() {
    return {
      sourceType: "local-git",
      extractedAt: new Date().toISOString(),
      repositoryPath: this.repoPath,
      repositoryRemote: null,
      gitHead: null,
      provider: "LocalGitProvider",
      scanMode: this.config.scanMode || "full"
    };
  }

  async validate() {
    const errors = [];
    const warnings = [];

    if (!this.config.repositoryPath) {
      errors.push("repositoryPath não configurado em config/product-history.config.json");
    } else if (!existsSync(this.repoPath)) {
      errors.push(`Pasta não encontrada: ${this.repoPath}`);
    } else if (!isGitRepository(this.repoPath)) {
      errors.push(`Não é um repositório Git válido: ${this.repoPath}`);
    } else {
      try {
        const meta = extractRepositoryMeta(this.repoPath);
        if (meta.totalCommits === 0) {
          errors.push("Repositório Git sem commits no HEAD atual");
        }
        if (!meta.remoteUrl) {
          warnings.push("Remote não configurado — proveniência remota indisponível");
        }
      } catch (err) {
        errors.push(err.message);
      }
    }

    return { ok: errors.length === 0, errors, warnings };
  }

  async extract() {
    const startedAt = new Date().toISOString();
    const t0 = Date.now();

    const validation = await this.validate();
    if (!validation.ok) {
      throw new Error(validation.errors.join("; "));
    }

    const repoMeta = extractRepositoryMeta(this.repoPath);
    let commits = extractCommits(this.repoPath, {
      since: this.config.since,
      until: this.config.until,
      maxCommits: this.config.maxCommits
    });

    commits = enrichCommitBodies(
      this.repoPath,
      commits,
      this.config.privacy?.excludeCommitBodies
    );

    const sourceMetadata = {
      ...this.getMetadata(),
      extractedAt: new Date().toISOString(),
      repositoryRemote: repoMeta.remoteUrl,
      gitHead: repoMeta.head
    };

    const productHistory = runPipeline({
      sourceMetadata,
      repoMeta,
      commits,
      config: this.config,
      extraction: {
        startedAt,
        finishedAt: null,
        durationMs: null,
        warnings: validation.warnings
      }
    });

    productHistory.extraction.finishedAt = new Date().toISOString();
    productHistory.extraction.durationMs = Date.now() - t0;

    return productHistory;
  }
}
