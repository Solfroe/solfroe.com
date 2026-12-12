---
name: test-maintenance
description: Write, fix, review, consolidate, or prune solfroe.com's Bun/Hugo tests, including suite audits. Excludes prose-only and deployment-only work.
---

# Test maintenance

Follow [AGENTS.md](../../../AGENTS.md) for shared checks and authority. Use
[code-maintenance](../code-maintenance/SKILL.md) when implementation maintenance
is also in scope. For a suite audit or a batch of consolidations or removals,
load [the audit procedure](references/audit.md).

## Choose the evidence

Identify the contract and a credible regression first. Use an existing suite
when it observes the right boundary. Add a test when requested, required, or
needed to catch a specific regression the suite would miss. Separate layers can
protect distinct rendering, interaction, process, and recovery contracts.

Record baseline failures before changing expectations. Derive expected results
from the contract or independent fixtures. When feasible, show that the regression
fails the intended assertion and the repair passes.

Compare the test’s name with what its assertions can detect. Could an empty
collection or one forbidden outcome pass unnoticed? If an internal refactor
alone would break the test, identify which contract requires that detail.

Exact output, call counts, mocks, source checks, and slower tests can earn their
place when they protect a concrete obligation such as RSS escaping, accessible
targets, license bytes, frame coalescing, or rollback order. Use existing entry
points before adding a test seam. Trace production and CLI callers before
removing one.

## Pick the test boundary

Find suites in `package.json` and run focused scripts directly with Bun.
`test-writing.mjs` and `test-helpers.mjs` are imported helpers.

- **Generated site.** `scripts/test.mjs` uses real Hugo and `tests/fixtures/` to
  exercise archive states, publication dates, metadata, and dormant article features.
- **Output and configuration.** `scripts/test-check.mjs` checks accepted and
  rejected generated output and base URLs.
- **Browser logic.** The main, Contents, and footnote suites run production JS
  in VM contexts. Match mocks to browser semantics and compare the fixture at
  initialization with the rendered markup. For example, the Discord copy button
  must start hidden for the test to detect a missing reveal. Use controlled
  timers for timing behavior. Browser layout and native focus require browser
  evidence.
- **Preview.** `scripts/test-preview.mjs` starts real Hugo with temporary content.
  It checks a selected port, draft opt-in, and wrapper exit after SIGTERM.
  Bound readiness checks against an observable response.
- **Deployment.** `scripts/test-deploy.mjs` combines real temporary Git repositories
  with simulated Docker. Preserve independent evidence for rollback, saved
  configuration, work preservation, cleanup, and privacy.

Run the affected suites and relevant shared checks. Update their entry points
if coverage moves. Describe whether evidence came from fixtures, a browser,
CI, or the live system, and report any unavailable verification.
