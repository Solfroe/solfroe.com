# Repository Guidelines

Ishmaam Khan’s personal site uses Hugo, Markdown, and vanilla JavaScript. Bun
runs the tooling, and Caddy serves the generated `dist/` directory.

## Work in scope

Use the request to define the outcome and how to verify it. Preserve existing
changes. Make and disclose material, reversible assumptions within scope.
Honor requests to discuss or report before editing. Finish authorized work and
its checks. Ask when intent, scope, or authorization needs a decision.

Use subagents as needed for independent investigation, testing, or review.
Scope assignments, coordinate edits, and verify findings.

Use [code-maintenance](.agents/skills/code-maintenance/SKILL.md) for defects,
refactors, and implementation audits. Use [test-maintenance](.agents/skills/test-maintenance/SKILL.md)
to write, review, or prune tests.

## Project and checks

`content/`, `layouts/`, and `assets/` hold site sources. `hugo.toml` sets the
`Asia/Dhaka` publication timezone. `data/contacts.toml` holds contact details.
`scripts/` and `tests/fixtures/` support builds and tests.

From the project root, use native Bun and Hugo at the versions in `package.json`
and `Dockerfile`. Set `HUGO_BIN` for a nondefault executable.

```sh
bun install --frozen-lockfile --ignore-scripts
bun run dev                 # localhost:1313; --drafts includes drafts
bun run format:check
bun run lint
bun run test                # includes lint
bun run test:deploy          # separate controlled suite
bun run build               # recreates dist/ and checks generated output
```

Keep ports configurable. `SITE_BASE_URL` takes an HTTP(S) origin without a
subpath. See [.env.example](.env.example).

Choose checks for the changed behavior. CI runs formatting and `bun run test`
in the image build, then checks HTTP 200/404. Run formatting locally for agent
docs, which the image build excludes. Run `test:deploy` separately for deployment
changes. It uses temporary Git repositories, a POSIX shell, and simulated Docker.
Verify layout and native interaction in a browser when available. Review the
diff or compare with a saved baseline if `.git` is absent. Report the outcome,
checks, and material limits in a self-contained reply.

## Site and code conventions

- Follow `.prettierrc.json` and `scripts/format.mjs`. Format root docs and
  `.agents/` Markdown. See `.prettierignore` for Hugo content, archetypes,
  Markdown fixtures, and the dynamic heading hook.
- Group imports as native, external, then local, with blank lines between groups.
  Alphabetize module paths and named imports. Review side-effect order after
  `bun run lint:fix`.
- Preserve Newsreader, yellow accents, Pale Blue Dot and Earth’s position,
  and existing wording unless requested. The Discord control sets its card
  layout. Blockquotes use a yellow left rule, italic prose, upright code and
  math, and no fill.
- Keep the biography visible with “On this page” links. Start articles from
  `archetypes/default.md` with `format: post` or `format: essay`. Writing is
  intentionally empty. Keep the archive introduction and suppress writing and tag
  routes while disabled. Show the homepage invitation only for published writing.
- Preserve subtitles, manual tags, date-only metadata, RSS, social previews,
  build-time math with MathML, equation references, endnotes, backlinks, and
  accessible footnote previews.
  Render `.Content` before reading page state or selecting assets in
  `layouts/_default/baseof.html`. Keep `layouts/partials/site-images.html`.
- Show article Contents for at least two H2/H3 entries, counting an optional
  Abstract and excluding the title. With JavaScript, desktop starts open outside
  the reading column with a plain-text heading. Closing and reopening preserve
  the article width and position. The reopen control scrolls with the date and
  nothing floats while Contents is closed. Mobile starts collapsed, expands
  inline, and closes on section selection. Desktop stays open on selection.
  Keep native `<details>` without JS.
- Preserve native fragments and history, no-JavaScript fallbacks, reduced motion,
  system and manual themes, and cross-tab theme synchronization.
- Keep the README minimal and licensing separate. Original work is CC0.
  Preserve third-party licenses and attribution. See [LICENSING.md](LICENSING.md)
  and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Production

Commits, pushes, publication, deployments, repository deletion, and history
resets require explicit authorization for the action. Keep development on native
tools, separate from production credentials, `.env`, Docker, and the production
checkout. In development, exercise `deploy.sh` only through the isolated
`test:deploy` fixtures. Never deploy to test.

Use the installed gateway configured by `SITE_GATEWAY` for production.
Keep its path and credentials private. Inspect supported actions when needed.

- After an authorized push to `origin/master`, run `check`. Run `deploy` only when
  separately authorized. `check` validates the Git revision.
- `deploy-local` publishes working files without a commit or push. For an
  authorized history reset, use `reset-stage` and pass only the approved digest
  to the requested reset action. A successful reset can remove the local
  `.git`. When reviewing a snapshot, check the local T3 transfer exclusions
  separately from Git and Docker ignores.
- After deployment, run `health` and verify [the public site](https://solfroe.com/).
  `status` confirms gateway access only.
- Changes to `deploy.sh`, `compose.yaml`, `Dockerfile`, `Caddyfile`, or
  `.dockerignore` require separate review and an updated production policy pin.
  Respect gateway rejections. Preserve build before replacement and rollback.
  Keep `deploy.sh` executable, tracked with its tests, and outside the Docker
  build context. Its `--pull` option requires a clean branch.
