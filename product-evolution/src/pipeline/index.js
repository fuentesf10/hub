import { createEmptyProductHistory } from "../schema/version.js";
import { normalizeCommits, buildContributors } from "./normalize.js";
import { buildSummary, buildRepositoryRecord, buildExtractionRecord } from "./summarize.js";
import { buildClusters } from "./cluster.js";
import { buildSuggestedEvents, buildReviewQueue, buildSuggestedCapabilities } from "./suggest-events.js";

export function runPipeline({ sourceMetadata, repoMeta, commits, config, extraction }) {
  const history = createEmptyProductHistory(sourceMetadata);

  const normalizedCommits = normalizeCommits(commits, config);
  history.commits = normalizedCommits;
  history.contributors = buildContributors(normalizedCommits, repoMeta.contributorCounts || {});
  history.tags = repoMeta.tags || [];
  history.repository = buildRepositoryRecord(repoMeta, normalizedCommits);
  history.summary = buildSummary(normalizedCommits, repoMeta);
  history.clusters = buildClusters(normalizedCommits, config);
  history.suggestedEvents = buildSuggestedEvents(history.clusters, config);
  history.reviewQueue = buildReviewQueue(history.suggestedEvents);
  history.capabilities.suggested = buildSuggestedCapabilities(history.suggestedEvents);
  history.capabilities.confirmed = [];
  history.extraction = buildExtractionRecord(normalizedCommits, {
    ...extraction,
    scanMode: sourceMetadata.scanMode
  });

  return history;
}
