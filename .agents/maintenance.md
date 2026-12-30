# Site maintenance checks

Paths and commands start at the repository root. Follow the [project instructions](../AGENTS.md)
for site behavior, verification, and permissions.

## Trace the change

A full implementation audit covers rendering and publication, browser behavior and styles,
tooling and tests, deployment controls, assets, and licensing. For narrower work, follow the
affected paths.

- **Publication.** Trace frontmatter through [writing.html](../layouts/partials/writing.html),
  the homepage, the list template, and RSS. Distinguish drafts, future articles, and disabled
  routes. Exercise article features with fixtures while the site has no published writing.
- **Rendering.** Follow markup hooks and equation shortcodes through page Store values to
  [baseof.html](../layouts/_default/baseof.html). Check the rendered Contents, math, and
  footnote assets even when templates compile.
- **Browser behavior.** Match selectors, focus targets, and state in `assets/js/` to the
  generated markup and [style.css](../assets/css/style.css). Check interactions and fallbacks
  with and without JavaScript.
- **Tooling and assets.** Follow [package scripts](../package.json) into `scripts/` and Hugo
  resource lookups through the mounts in [hugo.toml](../hugo.toml). In the output checker,
  decode HTML entities before URL escapes. Trace implicit template lookups, generated URLs,
  and licenses before removing files.

Reproduce defects when possible and repeat the failing case through the normal entry point
after a fix. Compare refactors with the same inputs. For performance claims, compare the same
metric on the same workload before and after. Label estimates and weigh maintenance costs.
Update affected callers, configuration, tests, and docs within scope.

## Choose the checks

`bun run test` runs lint and the main suites. Run focused scripts directly with Bun.
`scripts/test-writing.mjs` and `scripts/test-helpers.mjs` are imported helpers.
For a suite audit, account for all entry points, fixtures, helpers, and [CI checks](../.github/workflows/check.yml).
The [Docker build](../Dockerfile) runs formatting checks, tests, and the site build.
CI then checks HTTP 200 for the homepage and 404 for a missing page. Agent docs and deployment
tests need separate local checks.

- **Generated site.** [test.mjs](../scripts/test.mjs) runs Hugo with `tests/fixtures/`.
  Check archive states, publication dates, metadata, and article features.
  [test-check.mjs](../scripts/test-check.mjs) checks accepted and rejected output and base URLs.
- **Browser logic.** [Main](../scripts/test-main.mjs), [Contents](../scripts/test-contents.mjs),
  and [footnotes](../scripts/test-footnotes.mjs) run production JavaScript in VM contexts.
  Match mocks to browser behavior and initial fixtures to rendered markup. The Discord copy
  button must start hidden so a missing reveal fails the test. Control timers and animation
  frames. Check layout and native focus in a browser.
- **Preview.** [test-preview.mjs](../scripts/test-preview.mjs) starts Hugo with temporary content.
  Check executable paths, origin, selected port, draft opt-in, and wrapper exit after SIGTERM.
  Bound readiness checks against an observable response and clean up child processes.
- **Deployment.** `bun run test:deploy` runs [test-deploy.mjs](../scripts/test-deploy.mjs)
  separately with real temporary Git repositories and simulated Docker. Keep independent
  checks for work preservation, rollback order, saved configuration, cleanup, and privacy.
  Follow the [deployment test restrictions](../AGENTS.md#development-and-verification).

Group test changes by behavior. Preserve distinct checks for RSS escaping, accessible targets,
license bytes, and frame coalescing. Trace production, CLI, and CI users before removing a
test seam or moving coverage. Update affected entry points. Report which evidence came from
fixtures, a browser, CI, or an authorized live check.

For implementation or suite audits with fixes in scope, repeat the review until a fresh pass
finds no further material issues you can resolve in scope. Report any gaps and the evidence
and impact of unresolved findings. An audit can conclude that no changes are warranted.

## Self-hosting and recovery

These steps are for an operator managing a separate host. For local testing use only the
[isolated deployment fixtures](../AGENTS.md#development-and-verification).

1. Use a dedicated Git checkout with Docker and the Compose plugin. Review the working files,
   [build context](../.dockerignore), [image build](../Dockerfile), and [service settings](../compose.yaml).
   Preserve the previous image and configuration. Keep secrets out of the build context.
   The optional `dev` service mounts the whole checkout, including Git metadata. Build exclusions
   do not restrict bind mounts.
2. Set `SITE_BASE_URL` to the public HTTP(S) origin without a subpath, credentials, query, or fragment.
   Set `SITE_PORT` if port 8080 is occupied. The service binds to loopback. Route public HTTPS traffic
   through a reverse proxy to that port. See the [server configuration](../Caddyfile).
3. From the host checkout's root, [`./deploy.sh`](../deploy.sh) builds the current working files,
   including local edits. Use `./deploy.sh --pull` only on a clean branch to fast-forward from the same
   branch on `origin` or the configured `DEPLOY_REMOTE`. Neither mode pushes changes.
4. The build runs formatting, tests, and output validation before replacement. The script checks
   container health and image identity. Verify HTTP 200 at `/`, 404 on a missing path, and the changed
   page or asset through the public origin.

A build failure leaves the running service in place. If replacement fails, the script attempts to restore
the previous image and Compose configuration when available. On a first deployment there is no rollback
target. Fix the failure and retry. If the script refuses a configuration mismatch, restore the running
service's settings before retrying. Never delete an active deployment lock.

If rollback fails, preserve the recovery state under `$(git rev-parse --git-path solfroe-deploy)`.
Keep it private. Verify the saved `current.yaml` belongs to the previous service and its image is still
available locally. If either is uncertain, stop and recover a known-good image and configuration.
For an authorized manual restore from the host checkout's root, use the verified snapshot without rebuilding.

```sh
state=$(git rev-parse --git-path solfroe-deploy) &&
    docker compose --project-directory "$PWD" -f "$state/current.yaml" \
        up -d --no-deps --no-build --pull never --wait --wait-timeout 60 site
```

Recheck the running image, health, and HTTP responses. After rollback use the restored configuration
for service management until a successful deployment replaces it.
