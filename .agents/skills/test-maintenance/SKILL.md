---
name: test-maintenance
description: Write, debug, review or prune tests and fixtures. Skip when only running existing checks.
---

# Test maintenance

Start from the behavior contract and trace it to the implementation and nearby tests. If writing
tests first, use the agreed specification. A setup or import failure does not exercise the assertion.

For `full`, suite audits or substantial pruning, read [the audit workflow](references/audit.md).
For a focused comparison, use its [baseline](references/audit.md#establish-scope-and-baseline)
before edits and [measurement rules](references/audit.md#compare-like-with-like) afterward.
For findings-only reviews, report verified issues without edits.

## Choose what to protect

- Identify a plausible fault, the observable result it would change and what existing tests miss.
  Extend a nearby case when it already exercises that path. Add another layer only for a distinct contract.
- Derive expectations independently. A mock that performs the write under test can hide a missing write.
  Assert exact bytes, wording, call counts or order where the contract depends on them.
- Make negative cases satisfy earlier prerequisites. Check the reason for rejection and confirm
  that no unauthorized write or disclosure occurred. Preserve checks of which error wins when
  multiple conditions fail.
- Before removing a case, identify a surviving assertion that catches the same fault under the same
  conditions or explain why the case protects no supported behavior. Transfer unique checks first.
- Challenge the surviving suite at the stated boundaries for each affected role or mode. Where a
  plausible fault escapes, strengthen the relevant assertion within scope. A one-off probe leaves
  future runs unprotected.

## Choose the boundary

Use the smallest fixture that exercises the behavior. For protocol checks, capture actual serialized
requests at a controlled transport. Use an isolated instance of the real store when transaction or
restart semantics matter. For interrupted delivery, simulate failure before and after acceptance and
check for loss or duplicates after restart. Avoid production bypasses added solely for tests.

For intermittent failures, compare isolated and combined runs, checking order, seed and concurrency.
Prefer observable completion or controlled clocks over sleeps. Bound waits and retries. Clean up
resources and restore shared state even on failure.

## Verify the result

Use the project's test runner and confirm the intended cases ran. Distinguish product defects from
test, fixture and environment failures. Preserve valid expectations. For an out-of-scope defect, report
a reproducer. When practical, show the regression failing for the intended reason before the fix and
passing afterward. Run affected integration and concurrency checks. Report what passed, missing baseline
evidence and any behavior that still needs live validation.
