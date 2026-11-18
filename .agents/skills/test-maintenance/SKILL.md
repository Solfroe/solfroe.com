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

For a regression, demonstrate that faulty behavior fails the intended assertion
and that the repair passes, when feasible. Record baseline failures before
changing expectations. Derive expected results from the contract or independent
fixtures. Assert each forbidden outcome independently. Watch for assertions
that pass on empty collections and fixtures that already supply the state the
code should produce. Make the test name match what it exercises.

Exact output, call counts, mocks, source checks, and slower tests can earn their
place when they protect a concrete obligation such as RSS escaping, accessible
targets, license bytes, frame coalescing, or rollback order. Prefer observable
behavior over private implementation details. Use existing entry points before
adding a test seam. Trace production and CLI callers before removing one.

## Pick the test boundary

Find suites in `package.json` and run focused scripts directly with Bun.
`test-writing.mjs` and `test-helpers.mjs` are imported helpers.

- **Generated site.** `scripts/test.mjs` uses real Hugo and `tests/fixtures/` to
  exercise archive states, publication dates, metadata, and dormant article features.
- **Output and configuration.** `scripts/test-check.mjs` checks accepted and
  rejected generated output and base URLs.
- **Browser logic.** The main, Contents, and footnote suites run production JS
  in VM contexts. Match mocks to the template’s initial state and browser
  semantics. Use controlled timers for timing behavior. Browser layout and
  native focus require browser evidence.
- **Preview.** `scripts/test-preview.mjs` starts real Hugo with temporary content.
  It checks a selected port, draft opt-in, and wrapper exit after SIGTERM.
  Bound readiness checks against an observable response.
- **Deployment.** `scripts/test-deploy.mjs` combines real temporary Git repositories
  with simulated Docker. Preserve independent evidence for rollback, saved
  configuration, work preservation, cleanup, and privacy.

Run the affected suites and relevant shared checks. Update their entry points
if coverage moves. Describe whether evidence came from fixtures, a browser,
CI, or the live system, and report any unavailable verification.
