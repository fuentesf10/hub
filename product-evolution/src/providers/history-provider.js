/**
 * HistoryProvider — interface base para fontes de Product History.
 * Implementações: LocalGitProvider, FileImportProvider
 * Futuro: GitHubProvider, GitHubEnterpriseProvider
 */
export class HistoryProvider {
  constructor(config) {
    this.config = config;
  }

  async validate() {
    throw new Error("validate() must be implemented");
  }

  async extract() {
    throw new Error("extract() must be implemented");
  }

  getMetadata() {
    throw new Error("getMetadata() must be implemented");
  }
}
