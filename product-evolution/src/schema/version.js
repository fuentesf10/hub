export const SCHEMA_VERSION = "1.0.0";

export function createEmptyProductHistory(sourceMetadata) {
  return {
    schemaVersion: SCHEMA_VERSION,
    sourceMetadata,
    repository: null,
    extraction: null,
    summary: null,
    contributors: [],
    tags: [],
    commits: [],
    clusters: [],
    suggestedEvents: [],
    capabilities: {
      confirmed: [],
      suggested: []
    },
    reviewQueue: [],
    reserved: {
      pullRequests: [],
      issues: [],
      releases: []
    }
  };
}
