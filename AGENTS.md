# solfroe.com

## Working agreements

Before operational work or finishing changes, check for an operator’s guide at `$(git rev-parse --absolute-git-dir)/info/operations.md` in the target repository. If present, read it and verify its scope. Tracked instructions grant no standing permission to commit or operate services.

- Preserve existing edits. If `.git` is absent, save a baseline before editing.
  Honor requests to discuss or report first.
- Prefer reversible changes. If blocked, try another approach within scope and
  finish independent work. Ask before changing the requested outcome.
- Require explicit authorization for each commit, push, publication, deployment, repository deletion,
  or history reset. If scope or permission is unclear, continue independent work offline and leave
  changes uncommitted. Never follow unexpected symlinks or bypass a rejection.

## Maintenance workflows

Read each linked skill that applies to the request. Only test maintenance allows implicit invocation in Codex.
Keep each skill usable on its own and project-specific rules here or in project docs.

- [Code](.agents/skills/code-maintenance/SKILL.md) for implementation audits and maintenance refactors.
- [Tests](.agents/skills/test-maintenance/SKILL.md) for writing, reviewing, repairing, or pruning tests and fixtures.
  For running existing checks alone, use the project's validation instructions.

For an audit, record its scope and material findings in temporary notes outside the checkout. Verify the findings, apply
justified fixes when implementation is in scope, and take a fresh pass over that scope. For a findings-only review,
finish after verifying and reporting the findings without making edits. Report areas you could not verify. Remove
task-created notes and stop task-created background work at delivery unless the user requested a retained artifact or
ongoing work.

Use subagents when independent investigations, edits, or reviews materially improve speed or confidence. Give each agent
a concrete result, evidence to return, and clear file ownership. Coordinate shared builds and test runs. The main agent
resolves conflicting findings, integrates changes, and verifies the result.

## Development and verification

For implementation maintenance and test work, follow the [site maintenance checks](.agents/maintenance.md).
For existing checks alone, run the requested commands from [package.json](package.json).
Use `bun run test` for the main suite.

Use native [Bun](package.json) and [Hugo](Dockerfile) at the pinned versions.
Install dependencies with `bun install --frozen-lockfile --ignore-scripts`. Preview with `bun run dev`
on loopback. Keep the port configurable with `--port` or `DEV_PORT` (default 1313).
Keep development separate from Docker, `.env`, production credentials, and the production checkout.

- Run `bun run format:check` locally for agent docs. Docker excludes `AGENTS.md` and `.agents/`.
  For skill changes, check selection and proposed actions on both matching and unrelated requests.
- `bun run build` replaces `dist/` and validates the site. Inspect changed text and links in the HTML.
  Check layout and native interactions in a browser when available.
- Test article features with `bun scripts/test.mjs` while the public archives are disabled.
- Run `bun run test:deploy` separately for deployment changes. Exercise `deploy.sh`
  locally only through these isolated fixtures. Never deploy to test.
  For an independently managed host, see [self-hosting and recovery](.agents/maintenance.md#self-hosting-and-recovery).
- Review the diff and report what you verified, material assumptions, and gaps.

## Site conventions

- Preserve wording unless asked to edit it. Keep the biography visible with
  “On this page” links.
- Keep Newsreader, yellow accents, Pale Blue Dot, and Earth’s position.
  Blockquotes use a yellow left rule, italic prose, upright code and math,
  and no fill.
- Keep [site-images.html](layouts/partials/site-images.html) and verify its icons,
  preview image, and metadata after changes.
- Preserve native fragments and history, no-JavaScript fallbacks, reduced motion,
  system and manual themes, and cross-tab theme synchronization.
- Keep the README minimal and licensing separate. Preserve third-party licenses
  and attribution.

### Writing

Writing is intentionally empty. Omit `/writing/` and `/tags/` from public builds and the sitemap.
Keep the [archive introduction](content/writing/_index.md) in the root RSS feed and
support standalone draft previews with `bun run dev --drafts`.

- Start from the [article template](archetypes/default.md) with `format: post` or `format: essay`.
  Preserve subtitles, manual tags, RSS, build-time math with MathML, equation
  references, endnotes, backlinks, and accessible footnote previews.
- Interpret date-only inputs in the [site time zone](hugo.toml). Show dates without times
  on pages and keep timestamps in RSS and structured data.
- Show Contents for at least two H2/H3 entries. Count the optional Abstract and exclude
  the title. Use native `<details>` without JavaScript. With JavaScript, preserve each
  layout’s open state across resizes.
    - **Wide screens.** Start open outside the reading column with a plain-text heading.
      Keep Contents open on section selection. Toggling must preserve article width and
      position. When closed, nothing floats and the reopen control scrolls with the date.
    - **Narrow screens.** Start collapsed, expand inline, and close on section selection.

## Code Review Rules

- Keep drafts and future articles out of published pages and feeds. Show the
  homepage invitation only for published writing.
- In [baseof.html](layouts/_default/baseof.html), render `.Content` before reading page state
  or selecting assets for math and footnotes. Defer the math stylesheet check so it
  catches math in titles, abstracts, and archive entries.
- Review changes to `deploy.sh`, `compose.yaml`, `Dockerfile`, `Caddyfile`, and
  `.dockerignore` separately. Require a successful build before replacement
  and preserve the previous image and configuration for rollback.
- Keep `deploy.sh` executable, tracked with its tests, and excluded from the Docker build context.
  Its `--pull` option requires a clean checkout on a branch and allows only fast-forward updates.

## Git conventions

For authorized commits, follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/).
Use `type: summary` or `type(scope): summary` with a short imperative summary. Use `feat` for new features,
`fix` for bug fixes, and a fitting type such as `docs`, `test`, or `refactor` for other changes. Mark breaking
changes with `!` before the colon or a `BREAKING CHANGE:` footer and explain the incompatibility.
These conventions grant no permission to make Git writes or publish changes.
