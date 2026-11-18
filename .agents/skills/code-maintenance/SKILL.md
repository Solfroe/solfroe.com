---
name: code-maintenance
description: Debug defects, refactor implementation, or audit the solfroe.com Hugo/Bun codebase. Excludes test-only work, prose edits, new features, and deployment-only requests.
---

# Code maintenance

Use the [repository guide](../../../AGENTS.md) for site contracts, verification,
and authority. Use [test-maintenance](../test-maintenance/SKILL.md) when the
work involves test design or pruning. Paths below are relative to the project root.

## Define the result

For a defect, identify how to observe the failure and what should happen instead.
For a refactor, identify the demonstrated problem and the behavior to preserve.
Follow the affected entry points and consumers. For an audit, record the areas
reviewed, evidence, findings, and remaining gaps in working notes. A whole-project
audit covers rendering and publication, browser behavior and styles, tooling and
tests, deployment controls, assets, and licensing.

## Trace the relevant boundary

- **Writing and archives.** Follow frontmatter through `layouts/partials/writing.html`,
  the homepage, the list template, and RSS. `scripts/test.mjs` exercises enabled
  archives with fixture articles and checks route suppression on an empty build.
  Keep drafts, future publication, and disabled routes distinct. Empty production
  content alone gives no basis to remove article features.
- **Render state.** Follow the markup hooks and equation shortcodes through page
  Store values to `layouts/_default/baseof.html`. Content rendering can affect
  Contents, math, and footnote assets even when templates compile.
- **Browser behavior.** Match selectors, focus targets, and state in `assets/js/`
  to the generated markup and `assets/css/style.css`. Check both enhanced and
  native behavior when changing fallbacks or interactions.
- **Tooling and assets.** Trace `package.json` entry points into `scripts/` and
  Hugo resource lookups into `hugo.toml` mounts. Resolve HTML entities before
  interpreting URL escapes in the output checker. Preview tests launch real
  Hugo from temporary directories, where executable paths, ports, origins, and
  shutdown matter. Before removing assets, trace generated URLs and licensing
  as well as source references.

Reuse existing code when it serves the same responsibility. Preserve behavior
callers rely on and update affected tests, configuration, or docs when a contract
changes. Justify performance complexity against a plausible workload and benefit.

## Finish with evidence

Verify through the normal entry point. Exercise fixture articles for article
rendering changes, since the regular build has no articles. Follow the repository
guide for deployment control review and checks.

For an audit, review the diff and revisit the requested coverage after fixes.
Continue while evidence supports material work within scope. For each unresolved
finding, note the evidence and affected behavior. Report what was verified and
which areas remain unreviewed. An audit with no justified changes is complete
once the requested coverage has been assessed.
