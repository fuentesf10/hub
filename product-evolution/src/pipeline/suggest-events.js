import { slugify, confidenceLabel } from "../utils/index.js";

export function buildSuggestedEvents(clusters, config) {
  const minCommits = config.clustering?.minCommitsForSuggestion ?? 3;
  const events = [];
  let idx = 0;

  clusters.forEach((cluster) => {
    if (cluster.commitCount < minCommits && cluster.confidenceLevel === "low") return;

    idx += 1;
    const needsReview = cluster.confidenceLevel !== "high" || cluster.commitCount < minCommits;

    const event = {
      id: `event-${String(idx).padStart(3, "0")}`,
      type: mapCategoryToEventType(cluster.dominantCategory),
      title: cluster.title,
      period: cluster.period,
      confidence: cluster.confidence,
      confidenceLevel: cluster.confidenceLevel,
      validation: {
        status: "suggested",
        reviewedAt: null,
        reviewedBy: null,
        notes: needsReview ? "Insufficient context — needs human review" : null
      },
      evidence: {
        clusterId: cluster.id,
        commits: cluster.evidence.commits,
        contributors: cluster.evidence.contributors,
        files: cluster.evidence.files,
        modules: cluster.evidence.modules
      },
      interpretation: {
        principle: "COMMIT IS EVIDENCE, NOT PRODUCT STORY",
        suggestedCapabilityTitle: cluster.title,
        insufficientContext: needsReview
      }
    };

    events.push(event);
  });

  return events;
}

export function buildReviewQueue(suggestedEvents) {
  return suggestedEvents.map((event) => ({
    id: `review-${event.id}`,
    eventId: event.id,
    suggestedTitle: event.title,
    type: event.type,
    period: event.period,
    confidenceLevel: event.confidenceLevel,
    evidenceSummary: {
      commitCount: event.evidence.commits.length,
      contributorCount: event.evidence.contributors.length,
      fileCount: event.evidence.files.length
    },
    actions: ["confirm", "edit", "merge", "split", "ignore"],
    status: "pending"
  }));
}

export function buildSuggestedCapabilities(suggestedEvents) {
  return suggestedEvents.map((event) => ({
    id: `cap-suggested-${slugify(event.title)}-${event.id.split("-").pop()}`,
    title: event.title,
    period: event.period,
    description: `[SUGGESTED — requires human validation] Derived from cluster ${event.evidence.clusterId}`,
    status: "suggested",
    confidenceLevel: event.confidenceLevel,
    validation: { ...event.validation },
    evidence: {
      commits: event.evidence.commits,
      contributors: event.evidence.contributors,
      files: event.evidence.files.slice(0, 20)
    },
    journey: {
      challenge: null,
      obstacles: [],
      decisions: [],
      lessonsLearned: []
    },
    telemetry: [],
    outcomes: [],
    relatedGrandPrix: null,
    sourceEventId: event.id
  }));
}

function mapCategoryToEventType(category) {
  const map = {
    feature: "possible-feature",
    fix: "possible-improvement",
    refactor: "possible-refactor",
    security: "possible-capability",
    architecture: "possible-capability",
    observability: "possible-capability",
    performance: "possible-improvement",
    documentation: "possible-documentation",
    foundation: "possible-foundation",
    integration: "possible-integration",
    improvement: "possible-improvement",
    unknown: "possible-change"
  };
  return map[category] || "possible-change";
}
