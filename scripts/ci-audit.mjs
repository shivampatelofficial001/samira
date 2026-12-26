import { execSync } from "node:child_process";

// Dated upstream exception allowlist (review monthly; fails CI after expiry)
const ALLOWLIST = {
  nodemailer: {
    expiresAt: "2027-01-31",
    reason: "Transitive via next-auth@5.0.0-beta.32 -> @auth/core (no upstream fix yet, tracked under F-07).",
  },
};

let raw = "";
try {
  raw = execSync("npm audit --omit=dev --json", { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
} catch (err) {
  raw = err.stdout ? String(err.stdout) : "";
}

if (!raw.trim()) {
  console.error("Failed to read npm audit JSON output.");
  process.exit(1);
}

const report = JSON.parse(raw);
const vulns = report.vulnerabilities ?? {};
const now = new Date();
const failures = [];

for (const [pkg, info] of Object.entries(vulns)) {
  const sev = String(info.severity ?? "").toLowerCase();
  if (sev !== "high" && sev !== "critical") continue;

  const entry = ALLOWLIST[pkg];
  if (entry && new Date(entry.expiresAt) >= now) {
    console.log(`[ALLOWED until ${entry.expiresAt}] ${pkg} (${sev}): ${entry.reason}`);
    continue;
  }
  failures.push(`${pkg} (${sev})`);
}

if (failures.length > 0) {
  console.error("Blocking High/Critical vulnerabilities found:", failures.join(", "));
  process.exit(1);
}
console.log("CI dependency audit passed with no unexcepted High/Critical advisories.");
