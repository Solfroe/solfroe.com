# Repository Guidelines

Ishmaam Khan’s personal site uses Hugo, Markdown, and vanilla JavaScript. Bun
runs the tooling, and Caddy serves the generated `dist/` directory.

## Work in scope

Preserve existing changes. Honor requests to discuss or report before editing.
Complete authorized work and verify the requested result. Make reversible
choices within scope and disclose material assumptions.

If an approach fails, try another within scope. Ask before changing the
requested outcome. If a decision, permission, or dependency blocks part of
the task, finish independent work and explain what remains blocked and why.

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

If `.git` is absent, save a baseline before editing. Review the diff and report
what the relevant checks verified and any gaps.

CI runs formatting, `bun run test`, and the build in Docker, then checks HTTP
200 and 404. Choose local checks for the affected behavior.

- Check changed wording and links in the rebuilt page, such as `dist/index.html`
  for the homepage.
- Verify changes to layout or native interactions in a browser when available.
- Run `bun run format:check` locally for agent docs, which the image excludes.
  For skill changes, try a representative request and one outside the skill’s
  scope. Check skill selection and the proposed actions.
- For deployment changes, run `bun run test:deploy` separately. It uses temporary
  Git repositories, a POSIX shell, and simulated Docker.

## Site and code conventions

- [The format script](scripts/format.mjs) and [.prettierignore](.prettierignore)
  define Prettier’s scope. [ESLint](eslint.config.mjs) enforces alphabetized
  imports in native, external, then local groups. Review side-effect import
  order after `bun run lint:fix`.
- Preserve Newsreader, yellow accents, Pale Blue Dot and Earth’s position,
  and existing wording unless requested. Blockquotes use a yellow left rule,
  italic prose, upright code and math, and no fill.
- Keep `layouts/partials/site-images.html`. Check its generated icons, preview
  image, and metadata when changing them. Discord determines its own card layout.
- Keep the biography visible with “On this page” links. Start articles from
  `archetypes/default.md` with `format: post` or `format: essay`. Writing is
  intentionally empty. Keep the archive introduction and suppress writing and tag
  routes while disabled. Show the homepage invitation only for published writing.
- Preserve subtitles, manual tags, date-only metadata, RSS, social previews,
  build-time math with MathML, equation references, endnotes, backlinks, and
  accessible footnote previews.
  Render `.Content` before reading page state or selecting assets in
  `layouts/_default/baseof.html`.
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

- After an authorized push to `origin/master`, run `check` to validate the GitHub
  revision. Run `deploy` only when separately authorized.
- `snapshot` computes a local digest of the working files. Review
  `.t3-transfer-exclude` separately from Git and Docker ignores. When authorized,
  use `deploy-local` to publish the working files without a commit or push.
- For an authorized history reset, use `reset-stage` and pass only the approved
  digest to the requested reset action. A successful reset can remove the local
  `.git`.
- After deployment, run `health` and verify the expected result on
  [the public site](https://solfroe.com/). `status` confirms gateway access only.
- Changes to `deploy.sh`, `compose.yaml`, `Dockerfile`, `Caddyfile`, or
  `.dockerignore` require separate review. Respect gateway rejections. Build
  before replacing the running site and preserve rollback. Keep `deploy.sh`
  executable, tracked with its tests, and outside the Docker build context.
  Its `--pull` option requires a clean branch.
