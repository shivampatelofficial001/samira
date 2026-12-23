# SAMIRA v2.0 — Security & Dependency CVE SLA

## Cadence
- Monthly dependency audit (`npm audit --omit=dev`) on the 1st of each month.
- Automated monthly version checks via `.github/dependabot.yml`.
- Never run `npm audit fix --force` on production branches.

## Remediation SLA
- **Critical (CVSS 9.0–10.0):** 48 hours
- **High (CVSS 7.0–8.9):** 7 days (or documented upstream waiver)
- **Medium (CVSS 4.0–6.9):** 30 days
- **Low (CVSS < 4.0):** Next scheduled release

## Active Tracked Exceptions
- `next-auth@5.0.0-beta.32` -> `@auth/drizzle-adapter` -> `@auth/core` -> `nodemailer` (4 high transitive advisories; no upstream fix available). Re-evaluate when Auth.js v5 stable ships (**F-07**).
- CI `npm audit` remains non-blocking (`continue-on-error: true`) until upstream releases a patched version.
