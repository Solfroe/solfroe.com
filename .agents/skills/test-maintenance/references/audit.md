# Suite audit and pruning

## Establish scope and baseline

For `full`, read every authored test, parameter row, saved seed, fixture and support module in scope.
Include dynamically registered tests. For generated cases, review the generator, constraints, boundaries
and assertions. Record seeds for replay and distinguish exhaustive runs from samples. Identify skipped
or excluded paths. If no suite exists, say so and continue any requested new coverage.

Before edits, record the starting revision, local changes, relevant runtime and settings, and baseline
results including failures and skips. Capture any requested metrics while the baseline is available.

## Evaluate each change

Keep brief notes on the fault each case or generated family detects and whether to retain, repair,
consolidate or remove it. Trace suspected duplication through entry points, callers, the implementation
and neighboring tests. Check relevant defect history or dependency behavior when an unusual fixture
seems redundant.

Look for unnecessary application setup and duplicated layers. When reducing tables, keep representative
values for independent inputs and combinations that interact. Similar outputs can mask distinct checks
of authorization, defaults, serialization, persistence or recovery. For each proposed cut, record the
surviving assertion or the reason there is no useful contract. Check indirect users before dropping
shared helpers or fixtures.

For broad or risky cuts, seek independent review where authorized. Show which assertions survive and
ask which faults would escape. Before making a risky cut, introduce a reversible fault in an isolated
copy and confirm a surviving test detects it. Undo the fault before final checks. Keep a case if its
unique protection remains in doubt.

## Compare like with like

- For reductions, use the requested unit or count distinct runnable cases, including parameter rows.
  Count additions against removals. Moving cases into loops leaves the count unchanged. Separate case
  counts, test and support code size, and runtime. Repeat comparable runs before claiming a speedup.
- For coverage, use fresh runs with the same source scope, inputs, runtime and settings. Separate
  production code from fixtures. Include unexecuted files, flag missing data, avoid double-counting
  overlapping reports and explain any denominator change. Compare unrounded values against the
  requested tolerance. If ambiguous, report percentage points and relative change where defined.
  Coverage measures execution. Verify assertion strength separately.

After edits, review the revised suite against the original risks and run the affected checks. Report
verified findings, changes, measurements and gaps. Explain any target that would require sacrificing
distinct protections. Remove temporary profiles and notes unless requested as deliverables.
