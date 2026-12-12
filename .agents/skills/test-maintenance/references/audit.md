# Test audits and consolidation

Use this procedure for an audit or a batch of consolidations or removals.
Keep evidence in working notes unless the user asks for an artifact.

## Scope and baseline

Define the requested coverage and completion criteria. For a whole-suite audit,
account for every runnable entry point in `package.json`, imported helpers,
fixtures, and CI routing. Group by behavior such as generated output, browser
state, preview lifecycle, and deployment recovery. Record gaps in coverage of
the audit itself.

Capture the source revision or snapshot, pending changes, tool versions,
relevant environment, commands, and baseline results. Preserve the actual
failure and input for each failed check. Distinguish setup blockers from
assertion failures.

When comparing cost or size, use equivalent inputs, tools, commands, and
cache or process conditions. Report moves separately from removals. Counts of
files or lines cannot account for cases in loops and tables. Runtime and executed
coverage describe different properties from an assertion’s ability to catch a
regression. Evaluate any requested reduction against the protection it would remove.

## Decide what survives

For each candidate, read the test, applicable cases, setup, and teardown. Trace
the owner and consumers through imports, CLI entry points, Hugo lookups, or CI
as applicable. Compare the assertion with surviving coverage at the same
boundary. Record the test location, protected behavior, credible failure, decision,
and evidence for retention, repair, consolidation, removal, or deferral.

For removal or consolidation, identify the exact surviving assertions and what
must transfer, or establish that the contract itself has been retired. If the
evidence is incomplete, retain that case, record the gap, and continue with
independent candidates. Preserve distinct security, privacy, persistence,
configuration, recovery, and externally consumed output contracts.
For example, real Git work preservation and simulated rollback command order
each protect behavior that a successful HTTP probe cannot establish.

## Apply and verify

Work in batches that share a production owner or test boundary. Transfer useful
assertions before deleting their old home. For changed or moved protection,
use a focused faulty control when it adds confidence and check the failure
reason. Use an isolated copy for controls that could disturb shared work.

Trace newly unused fixtures, helpers, entry points, and test seams before
removing them. Repair a discovered product bug only within the authorized
scope. Otherwise keep its evidence and report it.

Run affected suites and applicable repository checks. Reuse valid results when
inputs and coverage are unchanged. For material pruning, use independent review
where available to compare removed assertions with the surviving tests. Revisit
the agreed scope until review finds no further material issues you can resolve.
Report changes, retained contracts, baseline and final results, comparable costs
when measured, and gaps or blockers.

## Upstream adaptation

Adapted from OpenClaw’s [test-audit skill](https://github.com/openclaw/openclaw/blob/e693b3323e902548a7bf19205e7afdc8aa359049/.agents/skills/test-audit/SKILL.md),
[audit reference](https://github.com/openclaw/openclaw/blob/e693b3323e902548a7bf19205e7afdc8aa359049/.agents/skills/test-audit/references/audit.md),
[campaign](https://github.com/openclaw/openclaw/blob/e693b3323e902548a7bf19205e7afdc8aa359049/.agents/skills/test-audit/CAMPAIGN.md),
[boundary guidance](https://github.com/openclaw/openclaw/blob/e693b3323e902548a7bf19205e7afdc8aa359049/docs/help/testing/writing-tests.md),
and [proof policy](https://github.com/openclaw/openclaw/blob/e693b3323e902548a7bf19205e7afdc8aa359049/.agents/skills/openclaw-testing/SKILL.md).
The workflow applies their approach to preserving evidence and grouping work to
this site’s Bun scripts, Hugo fixtures, and deployment boundaries.
