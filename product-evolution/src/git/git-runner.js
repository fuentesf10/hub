import { spawnSync } from "node:child_process";

export class GitError extends Error {
  constructor(message, details) {
    super(message);
    this.name = "GitError";
    this.details = details;
  }
}

export function gitRun(repoPath, args, options = {}) {
  const result = spawnSync("git", args, {
    cwd: repoPath,
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 256,
    ...options
  });

  if (result.error) {
    throw new GitError(`Git command failed: ${result.error.message}`, { args });
  }

  if (result.status !== 0) {
    const stderr = (result.stderr || "").trim();
    throw new GitError(stderr || `Git exited with code ${result.status}`, {
      args,
      stdout: result.stdout,
      stderr: result.stderr,
      status: result.status
    });
  }

  return (result.stdout || "").trimEnd();
}

export function gitRunSafe(repoPath, args) {
  try {
    return gitRun(repoPath, args);
  } catch {
    return null;
  }
}

export function isGitRepository(repoPath) {
  try {
    gitRun(repoPath, ["rev-parse", "--git-dir"]);
    return true;
  } catch {
    return false;
  }
}
