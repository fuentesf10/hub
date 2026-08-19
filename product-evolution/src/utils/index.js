const DEFAULT_IGNORE = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/.next/**",
  "**/coverage/**",
  "**/*.lock",
  "**/package-lock.json",
  "**/yarn.lock",
  "**/pnpm-lock.yaml",
  "**/*.min.js",
  "**/*.min.css",
  "**/*.map",
  "**/vendor/**",
  "**/.env",
  "**/.env.*"
];

export function compileIgnorePatterns(patterns = []) {
  const all = [...DEFAULT_IGNORE, ...patterns];
  return all.map((p) => p.replace(/\\/g, "/"));
}

export function shouldIgnorePath(filePath, patterns) {
  const normalized = filePath.replace(/\\/g, "/");
  return patterns.some((pattern) => minimatch(normalized, pattern, { dot: true }));
}

export function maskEmail(email, enabled = true) {
  if (!enabled || !email || !email.includes("@")) return email;
  const [local, domain] = email.split("@");
  const maskedLocal = local.length <= 2 ? "*".repeat(local.length) : `${local[0]}***${local[local.length - 1]}`;
  return `${maskedLocal}@${domain}`;
}

export function toModuleKey(filePath, depth = 2) {
  const parts = filePath.replace(/\\/g, "/").split("/").filter(Boolean);
  if (parts.length === 0) return "(root)";
  if (parts.length <= depth) return parts.join("/");
  return parts.slice(0, depth).join("/");
}

export function confidenceLabel(score) {
  if (score >= 0.75) return "high";
  if (score >= 0.45) return "medium";
  return "low";
}

export function slugify(text) {
  return String(text || "unknown")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "unknown";
}

export function parseConventionalCommit(subject) {
  const match = /^(?<type>[a-z]+)(?:\((?<scope>[^)]+)\))?(?<breaking>!)?(?:\s*:\s*)(?<description>.+)$/i.exec(subject || "");
  if (!match || !match.groups) return null;
  return {
    type: match.groups.type.toLowerCase(),
    scope: match.groups.scope || null,
    breaking: Boolean(match.groups.breaking),
    description: match.groups.description.trim()
  };
}

const TYPE_TO_CATEGORY = {
  feat: "feature",
  fix: "fix",
  refactor: "refactor",
  perf: "performance",
  docs: "documentation",
  test: "foundation",
  build: "foundation",
  ci: "integration",
  chore: "foundation",
  style: "foundation",
  revert: "fix"
};

export function classifyCommit(commit, files) {
  const conv = parseConventionalCommit(commit.subject);
  let category = "unknown";
  let confidence = 0.35;
  const signals = [];

  if (conv) {
    category = TYPE_TO_CATEGORY[conv.type] || "unknown";
    confidence = 0.72;
    signals.push(`conventional:${conv.type}`);
    if (conv.scope) signals.push(`scope:${conv.scope}`);
  }

  const paths = (files || []).map((f) => f.path).join(" ").toLowerCase();
  const subject = (commit.subject || "").toLowerCase();

  if (category === "unknown") {
    if (/security|vuln|cve|auth|permission/.test(subject + paths)) {
      category = "security";
      confidence = 0.55;
      signals.push("keyword:security");
    } else if (/refactor|restructure|rename/.test(subject)) {
      category = "refactor";
      confidence = 0.5;
      signals.push("keyword:refactor");
    } else if (/fix|bug|hotfix|patch/.test(subject)) {
      category = "fix";
      confidence = 0.5;
      signals.push("keyword:fix");
    } else if (/feat|feature|add|implement|introduce/.test(subject)) {
      category = "feature";
      confidence = 0.48;
      signals.push("keyword:feature");
    } else if (/doc|readme|comment/.test(subject + paths)) {
      category = "documentation";
      confidence = 0.45;
      signals.push("keyword:documentation");
    } else if (/arch|design|schema|model/.test(subject + paths)) {
      category = "architecture";
      confidence = 0.42;
      signals.push("keyword:architecture");
    } else if (/metric|telemetry|observ|monitor|log/.test(subject + paths)) {
      category = "observability";
      confidence = 0.42;
      signals.push("keyword:observability");
    }
  }

  if (files.length === 0 && commit.isMerge) {
    category = "integration";
    confidence = Math.max(confidence, 0.6);
    signals.push("merge-commit");
  }

  return {
    category,
    confidence: Math.min(1, confidence),
    confidenceLevel: confidenceLabel(confidence),
    signals
  };
}

// Node 22 may not have minimatch in path - use simple glob fallback
function minimatch(str, pattern, _opts) {
  const regex = pattern
    .replace(/\./g, "\\.")
    .replace(/\*\*/g, "{{GLOBSTAR}}")
    .replace(/\*/g, "[^/]*")
    .replace(/\{\{GLOBSTAR\}\}/g, ".*")
    .replace(/\?/g, ".");
  return new RegExp(`^${regex}$`, "i").test(str);
}
