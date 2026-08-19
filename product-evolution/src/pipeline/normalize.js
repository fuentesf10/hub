import {
  compileIgnorePatterns,
  shouldIgnorePath,
  maskEmail,
  toModuleKey,
  classifyCommit
} from "../utils/index.js";

export function normalizeCommits(commits, config) {
  const ignorePatterns = compileIgnorePatterns(config.ignorePatterns || []);
  const maskEmails = config.privacy?.maskEmails !== false;

  return commits.map((commit) => {
    const filteredFiles = (commit.files || []).filter((f) => !shouldIgnorePath(f.path, ignorePatterns));
    const classification = classifyCommit(commit, filteredFiles);

    return {
      sha: commit.sha,
      shortSha: commit.shortSha,
      author: {
        name: commit.author.name,
        email: maskEmails ? maskEmail(commit.author.email, true) : commit.author.email,
        emailMasked: maskEmails
      },
      date: commit.date,
      dateUnix: commit.dateUnix,
      subject: commit.subject,
      body: commit.body || "",
      parents: commit.parents || [],
      isMerge: commit.isMerge || false,
      refs: commit.refs || { branches: [], tags: [] },
      files: filteredFiles,
      stats: {
        filesChanged: filteredFiles.length,
        additions: filteredFiles.reduce((s, f) => s + f.additions, 0),
        deletions: filteredFiles.reduce((s, f) => s + f.deletions, 0)
      },
      classification: {
        category: classification.category,
        confidence: classification.confidence,
        confidenceLevel: classification.confidenceLevel,
        signals: classification.signals
      }
    };
  });
}

export function buildContributors(commits, repoContributorCounts = {}) {
  const map = new Map();

  commits.forEach((c) => {
    const key = c.author.email || c.author.name;
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        name: c.author.name,
        email: c.author.email,
        commitCount: 0,
        mergeCommitCount: 0,
        firstCommitDate: c.date,
        lastCommitDate: c.date
      });
    }
    const entry = map.get(key);
    entry.commitCount += 1;
    if (c.isMerge) entry.mergeCommitCount += 1;
    if (c.date < entry.firstCommitDate) entry.firstCommitDate = c.date;
    if (c.date > entry.lastCommitDate) entry.lastCommitDate = c.date;
  });

  Object.entries(repoContributorCounts).forEach(([name, count]) => {
    const existing = [...map.values()].find((v) => v.name === name);
    if (existing) existing.shortlogCount = count;
  });

  return [...map.values()].sort((a, b) => b.commitCount - a.commitCount);
}

export function dominantModule(files, depth = 2) {
  const counts = {};
  files.forEach((f) => {
    const key = toModuleKey(f.path, depth);
    counts[key] = (counts[key] || 0) + f.additions + f.deletions + 1;
  });
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return sorted[0]?.[0] || "(root)";
}
