import { toModuleKey } from "../utils/index.js";
import { dominantModule } from "./normalize.js";

const MONTH_NAMES = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function buildSummary(commits, repoMeta) {
  const nonMerge = commits.filter((c) => !c.isMerge);
  const mergeCommits = commits.length - nonMerge.length;

  const period = {
    start: commits[0]?.date || repoMeta.firstCommitDate || null,
    end: commits[commits.length - 1]?.date || repoMeta.lastCommitDate || null
  };

  const activityByMonth = buildActivityByMonth(commits);
  const activityByContributor = buildActivityByContributor(commits);
  const activityByModule = buildActivityByModule(nonMerge);
  const classificationBreakdown = buildClassificationBreakdown(commits);

  return {
    period,
    totalCommits: commits.length,
    mergeCommits,
    nonMergeCommits: nonMerge.length,
    engineeringActivityNote:
      "Commit count represents engineering activity, not product value or productivity.",
    activityByMonth,
    activityByContributor,
    activityByModule,
    classificationBreakdown,
    heatmapReady: {
      months: activityByMonth.map((m) => ({
        key: m.key,
        label: m.label,
        intensity: normalizeIntensity(m.commits, activityByMonth)
      }))
    }
  };
}

function buildActivityByMonth(commits) {
  const map = new Map();
  commits.forEach((c) => {
    const d = new Date(c.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    if (!map.has(key)) map.set(key, { key, label, commits: 0, mergeCommits: 0, nonMergeCommits: 0 });
    const entry = map.get(key);
    entry.commits += 1;
    if (c.isMerge) entry.mergeCommits += 1;
    else entry.nonMergeCommits += 1;
  });
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

function buildActivityByContributor(commits) {
  const map = new Map();
  commits.forEach((c) => {
    const key = c.author.name;
    if (!map.has(key)) map.set(key, { contributor: key, commits: 0, mergeCommits: 0 });
    const entry = map.get(key);
    entry.commits += 1;
    if (c.isMerge) entry.mergeCommits += 1;
  });
  return [...map.values()].sort((a, b) => b.commits - a.commits);
}

function buildActivityByModule(commits) {
  const map = new Map();
  commits.forEach((c) => {
    c.files.forEach((f) => {
      const mod = toModuleKey(f.path, 2);
      if (!map.has(mod)) map.set(mod, { module: mod, commits: new Set(), fileChanges: 0, linesChanged: 0 });
      const entry = map.get(mod);
      entry.commits.add(c.sha);
      entry.fileChanges += 1;
      entry.linesChanged += f.additions + f.deletions;
    });
  });
  return [...map.values()]
    .map((e) => ({
      module: e.module,
      commits: e.commits.size,
      fileChanges: e.fileChanges,
      linesChanged: e.linesChanged
    }))
    .sort((a, b) => b.linesChanged - a.linesChanged)
    .slice(0, 30);
}

function buildClassificationBreakdown(commits) {
  const map = {};
  commits.forEach((c) => {
    const cat = c.classification?.category || "unknown";
    map[cat] = (map[cat] || 0) + 1;
  });
  return map;
}

function normalizeIntensity(value, all) {
  const max = Math.max(...all.map((m) => m.commits), 1);
  return Math.round((value / max) * 100);
}

export function buildRepositoryRecord(repoMeta, commits) {
  return {
    name: repoMeta.name,
    path: repoMeta.path,
    remoteUrl: repoMeta.remoteUrl,
    currentBranch: repoMeta.currentBranch,
    defaultBranch: repoMeta.defaultBranch,
    head: repoMeta.head,
    firstCommitDate: repoMeta.firstCommitDate,
    lastCommitDate: repoMeta.lastCommitDate,
    totalCommits: commits.length,
    totalContributors: new Set(commits.map((c) => c.author.email || c.author.name)).size,
    branches: repoMeta.branches || [],
    tags: repoMeta.tags || []
  };
}

export function buildExtractionRecord(commits, extractionMeta) {
  const mergeCommits = commits.filter((c) => c.isMerge).length;
  return {
    startedAt: extractionMeta.startedAt,
    finishedAt: extractionMeta.finishedAt || null,
    durationMs: extractionMeta.durationMs || null,
    scanMode: extractionMeta.scanMode || "full",
    commitsExtracted: commits.length,
    mergeCommits,
    nonMergeCommits: commits.length - mergeCommits,
    lastScannedSha: commits[commits.length - 1]?.sha || null,
    warnings: extractionMeta.warnings || [],
    incrementalReady: true
  };
}
