/**
 * Season Adapter — converte Product History validada em dados da apresentação.
 * V1: stub com mapeamento conceitual. Não altera index.html automaticamente.
 *
 * Fluxo futuro:
 *   product-history.json (capabilities.confirmed)
 *     → deliveryHistory + grandsPrix
 *     → PRODUCT_EVOLUTION_DATA / SEASON_CONFIG
 */

export function toSeasonGrandPrix(confirmedCapability, index) {
  const num = String(index + 1).padStart(2, "0");
  return {
    id: confirmedCapability.relatedGrandPrix || `gp-${num}`,
    num: `GP ${num}`,
    name: confirmedCapability.title,
    status: "won",
    month: "[FROM HISTORY]",
    period: formatPeriod(confirmedCapability.period),
    map: { x: 0.1 + index * 0.1, y: 0.4 + (index % 3) * 0.08 },
    challenge: confirmedCapability.journey?.challenge || "[PLACEHOLDER]",
    whyItMattered: "[PLACEHOLDER]",
    obstacles: confirmedCapability.journey?.obstacles || [],
    upgrades: [confirmedCapability.description || confirmedCapability.title],
    result: "[PLACEHOLDER]",
    telemetry: buildGpTelemetry(confirmedCapability),
    lessonsLearned: confirmedCapability.journey?.lessonsLearned || [],
    evidence: {
      commits: confirmedCapability.evidence?.commits || [],
      contributors: confirmedCapability.evidence?.contributors || [],
      files: confirmedCapability.evidence?.files || [],
      sourceCapabilityId: confirmedCapability.id
    }
  };
}

export function adaptProductHistoryToSeason(productHistory) {
  const confirmed = productHistory.capabilities?.confirmed || [];
  const grandsPrix = confirmed.map((cap, i) => toSeasonGrandPrix(cap, i));

  return {
    deliveryHistory: {
      source: productHistory.sourceMetadata?.sourceType || "product-history",
      repository: productHistory.repository?.remoteUrl || productHistory.repository?.name,
      totalCommits: productHistory.summary?.totalCommits,
      totalContributors: productHistory.repository?.totalContributors,
      firstCommit: productHistory.summary?.period?.start?.slice(0, 10),
      latestRelease: productHistory.tags?.slice(-1)[0]?.name || null,
      sprints: [],
      capabilities: confirmed
    },
    grandsPrix,
    meta: {
      adaptedAt: new Date().toISOString(),
      schemaVersion: productHistory.schemaVersion,
      note: "Derived from validated Product History — not from raw git log"
    }
  };
}

function formatPeriod(period) {
  if (!period?.start || !period?.end) return "[PLACEHOLDER]";
  return `${period.start.slice(0, 10)} → ${period.end.slice(0, 10)}`;
}

function buildGpTelemetry(capability) {
  if (!capability.telemetry || Array.isArray(capability.telemetry)) {
    return capability.telemetry || {
      dimension: null,
      metrics: [],
      technologyOutcome: null,
      businessOutcome: null,
      chainRef: null
    };
  }
  return capability.telemetry;
}

export function adaptSuggestedToPreview(productHistory) {
  const suggested = productHistory.capabilities?.suggested || [];
  return suggested.map((cap, i) => ({
    ...toSeasonGrandPrix({ ...cap, relatedGrandPrix: null }, i),
    status: "suggested",
    num: `?${String(i + 1).padStart(2, "0")}`,
    validation: cap.validation
  }));
}
