---
name: code-maintenance
description: Audit or refactor existing code for correctness, constants, API call efficiency, or performance.
---

# Code maintenance

Identify the behavior or cost under review and a check that would expose a regression. Trace the relevant
implementation, callers, tests, and external contracts. Use isolated data and controlled dependencies.
For findings-only reviews, verify and report without editing files.

## Scope

Follow the affected paths and their dependencies. For `full`, apply all relevant checks below across
source, configuration, storage, tests, build and operational tooling in scope. Trace generated and
vendored material to its owner.

Trace relevant entry points, including dynamic registration and scheduled work, through authorization,
state changes and external effects. Check concurrent calls and replay. For external writes, distinguish
rejection, a lost reply and failure to record a successful result. Check partial batches.
Before removing or merging paths, account for public identifiers, retained data and who will finish
outstanding work.

- For `constants`, separate protocol limits, policy, defaults, and derived budgets. Share a value only when
  its consumers must change together. Check explicit overrides and test either side of each boundary as well
  as the boundary itself. Verify serialized sizes in the required units, such as bytes or code points.
- For `api-calls`, count physical requests and bytes per operation, including pages, redirects, parallel attempts,
  retries, and restarts. Distinguish cache hits from concurrent callers sharing one request. Check key equivalence,
  freshness, revocation, and cancellation by one caller. Preserve authorization, ownership, and proof of writes.
- For `performance`, measure representative workloads before adding complexity. Separate queue time, local work,
  and external latency. Measure first result and completion. Compare cold, warm, and saturated runs where relevant.
  Repeat comparable runs and check variation, errors, and timeouts before claiming a speedup.
  Check whether busy clients delay others. Profile likely costs such as allocations, I/O, and contention.

## Verification

When fixing a verified issue, update affected callers and checks. Compare before and after with equivalent inputs,
load, failure conditions, and safeguards. Run focused and applicable project checks. Revisit the requested scope.

Report the location, trigger, impact, and evidence for each finding. Distinguish measurements from estimates.
If measurement is unavailable, explain what the call path establishes and what remains unverified.
