import { parseConventionalCommit, confidenceLabel, toModuleKey } from "../utils/index.js";
import { dominantModule } from "./normalize.js";

export function buildClusters(commits, config) {
  const minCommits = config.clustering?.minCommitsForCluster ?? 2;
  const windowMs = (config.clustering?.timeWindowDays ?? 14) * 24 * 60 * 60 * 1000;
  const nonMerge = commits.filter((c) => !c.isMerge);

  const buckets = new Map();

  nonMerge.forEach((commit) => {
    const module = dominantModule(commit.files);
    const conv = parseConventionalCommit(commit.subject);
    const scope = conv?.scope || module;
    const bucketKey = `${scope}|${timeBucket(commit.dateUnix, windowMs)}`;
    if (!buckets.has(bucketKey)) {
      buckets.set(bucketKey, {
        scope,
        module,
        commits: [],
        signals: [`module:${module}`]
      });
    }
    buckets.get(bucketKey).commits.push(commit);
  });

  const clusters = [];
  let idx = 0;

  buckets.forEach((bucket) => {
    if (bucket.commits.length < minCommits) return;
    idx += 1;
    const sorted = [...bucket.commits].sort((a, b) => a.dateUnix - b.dateUnix);
    const shas = sorted.map((c) => c.sha);
    const contributors = [...new Set(sorted.map((c) => c.author.name))];
    const files = new Set();
    sorted.forEach((c) => c.files.forEach((f) => files.add(f.path)));

    const categories = {};
    sorted.forEach((c) => {
      const cat = c.classification.category;
      categories[cat] = (categories[cat] || 0) + 1;
    });
    const dominantCategory = Object.entries(categories).sort((a, b) => b[1] - a[1])[0]?.[0] || "unknown";

    const title = humanizeClusterTitle(bucket.scope, bucket.module, dominantCategory);
    const confidence = computeClusterConfidence(sorted, contributors.length, files.size);

    clusters.push({
      id: `cluster-${String(idx).padStart(3, "0")}`,
      title,
      period: {
        start: sorted[0].date,
        end: sorted[sorted.length - 1].date
      },
      dominantModule: bucket.module,
      dominantCategory,
      commitCount: sorted.length,
      contributorCount: contributors.length,
      filesTouched: files.size,
      confidence,
      confidenceLevel: confidenceLabel(confidence),
      signals: [
        ...bucket.signals,
        `timeWindow:${config.clustering?.timeWindowDays ?? 14}d`,
        `category:${dominantCategory}`
      ],
      evidence: {
        commits: shas,
        contributors,
        files: [...files].slice(0, 50),
        modules: topModules(sorted)
      }
    });
  });

  return clusters.sort((a, b) => b.commitCount - a.commitCount);
}

function timeBucket(dateUnix, windowMs) {
  return Math.floor(dateUnix / windowMs);
}

function humanizeClusterTitle(scope, module, category) {
  if (scope && scope !== module && !scope.includes("/")) {
    return titleCase(scope.replace(/[-_]/g, " "));
  }
  const mod = module.split("/").pop() || module;
  return `${titleCase(mod.replace(/[-_]/g, " "))} (${category})`;
}

function titleCase(s) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function computeClusterConfidence(commits, contributorCount, fileCount) {
  let score = 0.3;
  if (commits.length >= 3) score += 0.15;
  if (commits.length >= 8) score += 0.15;
  if (contributorCount >= 2) score += 0.1;
  if (fileCount >= 5) score += 0.1;
  const sameCategory = commits.every((c) => c.classification.category === commits[0].classification.category);
  if (sameCategory) score += 0.1;
  return Math.min(0.95, score);
}

function topModules(commits) {
  const counts = {};
  commits.forEach((c) => {
    c.files.forEach((f) => {
      const m = toModuleKey(f.path, 2);
      counts[m] = (counts[m] || 0) + 1;
    });
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([module, changes]) => ({ module, changes }));
}
