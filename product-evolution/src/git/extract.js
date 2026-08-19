import { gitRun, gitRunSafe } from "../git/git-runner.js";

export function extractRepositoryMeta(repoPath) {
  const head = gitRunSafe(repoPath, ["rev-parse", "HEAD"]);
  const name = repoPath.replace(/\\/g, "/").split("/").pop() || "repository";
  const remoteLine = gitRunSafe(repoPath, ["remote", "-v"]);
  const remoteUrl = remoteLine
    ? remoteLine.split("\n").find((l) => l.includes("(fetch)"))?.split(/\s+/)[1] || null
    : null;
  const currentBranch = gitRunSafe(repoPath, ["branch", "--show-current"]) || null;
  const defaultBranchRaw = gitRunSafe(repoPath, ["symbolic-ref", "refs/remotes/origin/HEAD"]);
  const defaultBranch = defaultBranchRaw
    ? defaultBranchRaw.replace("refs/remotes/origin/", "")
    : currentBranch;

  const branchesRaw = gitRunSafe(repoPath, ["branch", "-a", "--format=%(refname:short)"]);
  const branches = branchesRaw ? branchesRaw.split("\n").filter(Boolean) : [];

  const tagsRaw = gitRunSafe(repoPath, ["tag", "-l", "--format=%(refname:short)|%(creatordate:iso-strict)"]);
  const tags = tagsRaw
    ? tagsRaw.split("\n").filter(Boolean).map((line) => {
        const [ref, date] = line.split("|");
        return { name: ref, date: date || null, inferredRelease: true };
      })
    : [];

  const totalCommits = Number(gitRunSafe(repoPath, ["rev-list", "--count", "HEAD"]) || 0);

  const firstCommitDate = gitRunSafe(repoPath, [
    "log", "--reverse", "--format=%aI", "-1"
  ]);
  const lastCommitDate = gitRunSafe(repoPath, [
    "log", "--format=%aI", "-1"
  ]);

  const shortlogRaw = gitRunSafe(repoPath, ["shortlog", "-sn", "--all"]);
  const contributorCounts = {};
  if (shortlogRaw) {
    shortlogRaw.split("\n").filter(Boolean).forEach((line) => {
      const m = /^\s*(\d+)\s+(.+)$/.exec(line);
      if (m) contributorCounts[m[2].trim()] = Number(m[1]);
    });
  }

  return {
    name,
    path: repoPath,
    remoteUrl,
    currentBranch,
    defaultBranch,
    head,
    firstCommitDate,
    lastCommitDate,
    totalCommits,
    branches,
    tags,
    contributorCounts
  };
}

export function extractCommits(repoPath, options = {}) {
  const args = [
    "log",
    "--date=iso-strict",
    "--pretty=format:@COMMIT@%H|%h|%an|%ae|%aI|%at|%s|%P|%D",
    "--numstat",
    "--no-renames"
  ];

  if (options.since) args.push(`--since=${options.since}`);
  if (options.until) args.push(`--until=${options.until}`);
  if (options.maxCommits) args.push(`-n`, String(options.maxCommits));

  const raw = gitRun(repoPath, args);
  return parseGitLogNumstat(raw);
}

function parseGitLogNumstat(raw) {
  const commits = [];
  const blocks = raw.split("@COMMIT@").filter(Boolean);

  for (const block of blocks) {
    const lines = block.split("\n");
    const header = lines[0]?.trim();
    if (!header) continue;

    const parts = header.split("|");
    if (parts.length < 8) continue;

    const [sha, shortSha, authorName, authorEmail, dateIso, dateUnix, subject, parentsRaw, refsRaw] = parts;
    const parents = (parentsRaw || "").split(" ").filter(Boolean);
    const files = [];

    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (!line) continue;
      const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
      if (!m) continue;
      const additions = m[1] === "-" ? 0 : Number(m[1]);
      const deletions = m[2] === "-" ? 0 : Number(m[2]);
      files.push({
        path: m[3],
        status: inferFileStatus(additions, deletions),
        additions,
        deletions
      });
    }

    commits.push({
      sha,
      shortSha,
      author: { name: authorName, email: authorEmail },
      date: dateIso,
      dateUnix: Number(dateUnix),
      subject,
      body: "",
      parents,
      isMerge: parents.length > 1,
      refs: parseRefs(refsRaw || ""),
      files,
      stats: {
        filesChanged: files.length,
        additions: files.reduce((s, f) => s + f.additions, 0),
        deletions: files.reduce((s, f) => s + f.deletions, 0)
      }
    });
  }

  return commits.reverse();
}

function inferFileStatus(additions, deletions) {
  if (additions > 0 && deletions === 0) return "added";
  if (additions === 0 && deletions > 0) return "deleted";
  return "modified";
}

function parseRefs(refsRaw) {
  const refs = { branches: [], tags: [] };
  refsRaw.split(",").map((r) => r.trim()).filter(Boolean).forEach((ref) => {
    if (ref.startsWith("tag:")) refs.tags.push(ref.replace("tag:", "").trim());
    else if (ref.includes("origin/")) refs.branches.push(ref.trim());
    else if (ref.startsWith("HEAD")) refs.branches.push(ref);
    else refs.branches.push(ref);
  });
  return refs;
}

export function enrichCommitBodies(repoPath, commits, excludeBodies) {
  if (excludeBodies) return commits;
  return commits.map((c) => {
    const body = gitRunSafe(repoPath, ["log", "-1", "--format=%B", c.sha]);
    return { ...c, body: body || "" };
  });
}
