---
name: code-maintenance
description: Debug defects, refactor implementation, or audit the solfroe.com Hugo/Bun codebase. Excludes test-only work, prose edits, new features, and deployment-only requests.
---

# Code maintenance

Use the [repository guide](../../../AGENTS.md) for site contracts, verification,
and authority. Use [test-maintenance](../test-maintenance/SKILL.md) when the
work involves test design or pruning. Paths below are relative to the project root.

## Define the result

Check the premise against the implementation and its consumers. Distinguish
configured rules from incidental patterns in nearby files. For a defect,
reproduce the failure when possible and identify the expected result. For a
refactor, name the problem and capture the behavior to preserve.

For an audit, track coverage, evidence, findings, and gaps in working notes.
A whole-project audit covers rendering and publication, browser behavior and
styles, tooling and tests, deployment controls, assets, and licensing.

## Trace the relevant boundary

- **Writing and archives.** Follow frontmatter through `layouts/partials/writing.html`,
  the homepage, the list template, and RSS. Keep drafts, future publication,
  and disabled routes distinct. Article features remain supported while
  writing is disabled.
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

Before removing or consolidating code, trace callers and implicit consumers
such as Hugo template lookups. Identify where each supported behavior will
survive. Update affected tests, configuration, and docs when a contract changes.
For performance claims, compare the same metric on the same workload before
and after. Label unmeasured gains as estimates and weigh maintenance cost.

## Finish with evidence

Repeat the failing case through the normal entry point after a fix. For a
refactor, compare results before and after with the same inputs. For article
rendering, run `bun scripts/test.mjs`. It exercises fixture articles and checks
route suppression on an empty build. The regular build has no articles.

For audits, revisit the requested coverage after fixes until a fresh review
finds no further material issues you can resolve in scope. Report unreviewed
areas and the evidence and impact of unresolved findings. An audit can
conclude that no changes are warranted.
