# solfroe.com

## Working agreements

- Preserve existing edits. If `.git` is absent, save a baseline before editing.
  Honor requests to discuss or report first.
- Use [code-maintenance](.agents/skills/code-maintenance/SKILL.md) for defects,
  refactors, and implementation audits. Use
  [test-maintenance](.agents/skills/test-maintenance/SKILL.md) for test work.
- Use subagents as needed for independent investigation, testing, or review.
  Coordinate edits and verify findings.
- Prefer reversible changes. If blocked, try another approach within scope and
  finish independent work. Ask before changing the requested outcome.

## Development and verification

Use native Bun and Hugo at the versions in [package.json](package.json) and
[Dockerfile](Dockerfile). Install with `bun install --frozen-lockfile --ignore-scripts`.
Keep ports configurable and development separate from Docker, production
credentials, `.env`, and the production checkout.

- For agent docs, run `bun run format:check` locally. Docker excludes
  `AGENTS.md` and `.agents/`. For skill changes, check selection and proposed
  actions with one request in scope and one outside it.
- Use `bun scripts/test.mjs` to exercise articles while writing is disabled.
  Check changed text and links in rebuilt HTML. Verify layout and native
  interactions in a browser when available.
- For deployment changes, run `bun run test:deploy` separately. Exercise
  `deploy.sh` locally only through these isolated fixtures. Never deploy to test.
- Review the diff and report what you verified, material assumptions, and gaps.

## Site conventions

- Preserve wording unless asked to edit it. Keep the biography visible with
  “On this page” links.
- Keep Newsreader, yellow accents, Pale Blue Dot, and Earth’s position.
  Blockquotes use a yellow left rule, italic prose, upright code and math,
  and no fill.
- Keep `layouts/partials/site-images.html`. Verify its generated icons, preview
  image, and metadata after changes.
- Preserve native fragments and history, no-JavaScript fallbacks, reduced motion,
  system and manual themes, and cross-tab theme synchronization.
- Keep the README minimal and licensing separate. Preserve third-party licenses
  and attribution.

### Writing

Writing is intentionally empty. Keep writing and tag routes disabled while
preserving the archive introduction and article features.

- Start from `archetypes/default.md` with `format: post` or `format: essay`.
  Preserve subtitles, manual tags, date-only metadata, RSS, build-time math
  with MathML, equation references, endnotes, backlinks, and accessible
  footnote previews.
- Show Contents for at least two H2/H3 entries, counting an optional Abstract
  and excluding the title. Keep native `<details>` without JavaScript.
- With JavaScript on desktop, open Contents outside the reading column with a
  plain-text heading. Keep it open on section selection. Toggling must preserve
  article width and position. While closed, nothing floats and the reopen
  control scrolls with the date.
- With JavaScript on mobile, start collapsed, expand inline, and close on
  section selection.

## Code Review Rules

- Keep drafts and future articles out of published pages and feeds. Show the
  homepage invitation only for published writing.
- In `layouts/_default/baseof.html`, render `.Content` before reading page state
  or selecting assets. Reordering can drop math styles or footnote previews.
- Review changes to `deploy.sh`, `compose.yaml`, `Dockerfile`, `Caddyfile`, and
  `.dockerignore` separately. Require a successful build before replacement
  and preserve the previous image and configuration for rollback.

## Production

Commits, pushes, publication, deployments, repository deletion, and history
resets each require explicit authorization. Use the installed gateway
(`"$SITE_GATEWAY" --help`). Keep its path and credentials private and respect
rejections.

- Review working files and `.t3-transfer-exclude` separately from Git and Docker
  ignores. T3 can include unstaged and untracked files. Use `snapshot` to
  verify the digest, size, and file count.
- To commit and push to GitHub `master`, use
  `"$SITE_GATEWAY" publish "Commit message"` with one line of up to 1024 bytes.
  It commits the working snapshot without deploying. No local commit or
  GitHub token is needed.
- After pushing to `origin/master`, run `check` and confirm the revision matches
  the pushed commit. In a local checkout, fetch `origin/master` and compare
  trees before syncing. Preserve local commits and edits.
- Deploy only with separate authorization. Use `deploy` for GitHub `master` or
  `deploy-local` for the working snapshot. Neither pushes to GitHub. Run
  `health` afterward and verify [the public site](https://solfroe.com/).
  If output changed, check a changed page or asset against the intended build.
  `status` confirms gateway access only.
- For history resets, run `reset-stage` and pass only the approved digest to
  the requested reset action. A successful reset can remove the local `.git`.
- Keep `deploy.sh` executable, tracked with its tests, and excluded from the
  Docker build context. Its `--pull` option requires a clean branch.
