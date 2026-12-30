import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
	chmodSync,
	copyFileSync,
	existsSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

// Compare operations that change the running site, independently of diagnostics and inspections.
function deploymentActions(log) {
	const actions = [];
	for (const line of log.trim().split('\n')) {
		const [, command, snapshot] = line.match(/^\S+ (.*) \[(.*)\]$/);
		if (command.startsWith('compose build ')) actions.push(`build ${basename(snapshot)}`);
		if (command.startsWith('compose up ')) {
			const args = command.split(' ');
			assert(args.includes('--wait'), `Missing health check: ${line}`);
			assert.match(command, / --wait-timeout [1-9]\d*(?: |$)/, 'Health checks must have a finite timeout');
			assert(args.includes('--no-build'), `Replacement must use the prebuilt image: ${line}`);
			assert(args.includes('--no-deps'), `Replacement must leave other services untouched: ${line}`);
			assert(command.endsWith(' site'), `Expected replacement of the site service: ${line}`);
			actions.push(`up ${basename(snapshot)}`);
		}
		if (/^image (tag|rm) /.test(command)) actions.push(command);
	}
	return actions;
}

const root = mkdtempSync(join(tmpdir(), 'solfroe-deploy-'));
try {
	const bin = join(root, 'bin');
	mkdirSync(bin);
	// Keep both Git and the deployment shell inside the local fixtures, even when
	// the caller has configured a different checkout, remote or Git hooks.
	const env = {
		PATH: `${bin}:${process.env.PATH}`,
		HOME: root,
		GIT_CONFIG_NOSYSTEM: '1',
		GIT_ALLOW_PROTOCOL: 'file',
		GIT_AUTHOR_NAME: 'Test',
		GIT_AUTHOR_EMAIL: 'test@example.test',
		GIT_COMMITTER_NAME: 'Test',
		GIT_COMMITTER_EMAIL: 'test@example.test',
	};
	// Fail only the status read in the deployment shell. All other Git calls are real.
	writeFileSync(
		join(bin, 'git'),
		`#!/bin/sh
case "\${SCENARIO:-}:$1" in
  status-failure:status|local-status-failure:status) echo 'Cannot inspect checkout' >&2; exit 1 ;;
esac
PATH=\${PATH#*:} exec git "$@"
`,
		{ mode: 0o755 },
	);
	writeFileSync(
		join(bin, 'docker'),
		`#!/bin/sh
set -eu
snapshot=''
if [ "\${1:-}" = compose ] && [ "\${2:-}" = --project-directory ]; then
  if [ "$3" != "$PWD" ] || [ "$4" != -f ]; then echo "Unexpected Docker command: $*" >&2; exit 2; fi
  snapshot=$5
  shift 5
  set -- compose "$@"
fi
printf '%s %s [%s]\\n' "\${SITE_IMAGE:-unset}" "$*" "$snapshot" >> "$DEPLOY_LOG"
case "$*" in
  'compose version'|'info') exit 0 ;;
  'compose ps -q site')
    case "$snapshot" in
      *candidate.yaml)
        case "$SCENARIO" in
          missing-container) exit 0 ;;
          stale-container) echo previous-container; exit 0 ;;
          lookup-failure) echo current-container; exit 1 ;;
          extra-container) echo another-container ;;
        esac
        echo current-container ;;
      *previous.yaml|*current.yaml)
        [ "$SCENARIO" != missing-restored-container ] || exit 0
        echo restored-container ;;
      *)
        [ "$SCENARIO" != edit-before-pull ] || echo 'keep me' > local.txt
        case "$SCENARIO" in first-deploy*) exit 0 ;; esac
        echo previous-container ;;
    esac ;;
  'compose config --images site')
    [ "$SCENARIO" != edit-after-pull ] || echo 'keep me' > local.txt
    case "$SCENARIO" in
      local-image-empty) exit 0 ;;
      local-image-digest) echo 'solfroe@sha256:current' ;;
      local-image-multiple) printf 'solfroe:local\\nsolfroe:other\\n' ;;
      *) echo solfroe:local ;;
    esac ;;
  'compose config --hash site')
    test "$SITE_IMAGE" = solfroe:previous
    printf 'site hash-%s\\n' "$(cat compose.yaml)" ;;
  'compose config site') printf 'name: test\\nservices:\\n  site:\\n    image: %s\\n    environment:\\n      RELEASE: %s\\n' "$SITE_IMAGE" "$(cat compose.yaml)" ;;
  'compose port site 8080') echo "127.0.0.1:\${SITE_PORT:-8080}" ;;
  'inspect --format {{.Image}} previous-container'|'inspect --format {{.Image}} restored-container') echo sha256:previous ;;
  'inspect --format {{.Image}} current-container') echo sha256:current ;;
  'inspect --format {{.Config.Image}} previous-container') echo solfroe:previous ;;
  'inspect --format {{index .Config.Labels "com.docker.compose.config-hash"}} previous-container')
    [ "$SCENARIO" = local-missing-hash ] || echo hash-old-config ;;
  'compose build --pull site')
    grep -Fxq "    image: $SITE_IMAGE" "$snapshot"
    grep -q "RELEASE: $EXPECTED_CONFIG" "$snapshot"
    case "$SCENARIO" in
      commit-during-build) git commit -q --allow-empty -m "Concurrent edit" ;;
      edit-during-build) echo 'keep me' > local.txt ;;
      branch-during-build) git checkout -qb other ;;
    esac
    if [ "$SCENARIO" = local-dirty ]; then
      test "$(cat local.txt)" = 'keep me'
      test "$(cat staged.txt)" = 'staged change'
      test "$(cat unstaged.txt)" = 'unstaged change'
      test ! -f removed.txt
    fi
    [ "$SCENARIO" != build-failure ] ;;
  'compose up '*)
    case "$snapshot" in
      *previous.yaml)
        grep -q 'image: sha256:previous' "$snapshot"
        grep -q 'RELEASE: old-config' "$snapshot"
        [ "$SCENARIO" != rollback-failure ] ;;
      *candidate.yaml)
        case "$SCENARIO" in
          interrupted) kill -TERM "$PPID"; exit 0 ;;
          interrupted-failure) kill -TERM "$PPID"; exit 1 ;;
          health-failure|first-deploy-failure|cached-rollback|rollback-failure|local-health-failure|missing-restored-container) exit 1 ;;
        esac ;;
      *) exit 2 ;;
    esac ;;
  'compose logs '*) echo 'health check failed' ;;
  'image inspect '*) test "$5" = "$SITE_IMAGE"; echo sha256:current ;;
  'image tag sha256:current solfroe:local'|'image tag sha256:previous solfroe:local') exit 0 ;;
  'image ls '*)
    echo 'solfroe:current sha256:current'
    [ "$SCENARIO" = first-deploy ] || printf 'solfroe:previous sha256:previous\\nsolfroe:old sha256:old\\nunrelated:old sha256:unrelated\\n' ;;
  'image rm solfroe:old') exit 0 ;;
  *) echo "Unexpected Docker command: $*" >&2; exit 2 ;;
esac
`,
		{ mode: 0o755 },
	);
	function git(cwd, ...args) {
		const result = spawnSync('git', args, { cwd, encoding: 'utf8', env });
		assert.equal(result.status, 0, result.stderr);
		return result.stdout.trim();
	}
	function checkoutState(cwd) {
		// Porcelain status alone cannot tell whether an already modified file was overwritten.
		const files = readdirSync(cwd).filter((name) => name !== '.git');
		return {
			branch: git(cwd, 'branch', '--show-current'),
			head: git(cwd, 'rev-parse', '--revs-only', 'HEAD'),
			status: git(cwd, 'status', '--porcelain', '--untracked-files=normal'),
			index: git(cwd, 'ls-files', '--stage'),
			files: Object.fromEntries(files.map((name) => [name, readFileSync(join(cwd, name), 'utf8')])),
		};
	}
	for (const scenario of [
		'success',
		'first-deploy',
		'first-deploy-failure',
		'build-failure',
		'health-failure',
		'cached-rollback',
		'rollback-failure',
		'missing-container',
		'stale-container',
		'extra-container',
		'lookup-failure',
		'missing-restored-container',
		'interrupted',
		'interrupted-failure',
		'edit-before-pull',
		'edit-after-pull',
		'edit-during-build',
		'branch-during-build',
		'commit-during-build',
		'status-failure',
		'local-status-failure',
		'local-linked-state',
		'local-linked-config',
		'local-linked-container',
		'dirty-pull',
		'diverged',
		'detached-pull',
		'locked',
		'local-clean',
		'local-dirty',
		'local-detached',
		'local-unborn',
		'local-health-failure',
		'local-image-empty',
		'local-image-digest',
		'local-image-multiple',
		'local-unsaved-config',
		'local-empty-config',
		'local-stale-config',
		'local-missing-hash',
	]) {
		const pull = !scenario.startsWith('local-');
		const folder = join(root, scenario);
		const remote = join(folder, 'remote.git');
		const seed = join(folder, 'seed');
		const checkout = join(folder, 'checkout');
		mkdirSync(folder);
		git(folder, 'init', '--bare', remote);
		git(folder, 'init', '-b', 'main', seed);
		copyFileSync(resolve('.gitignore'), join(seed, '.gitignore'));
		copyFileSync(resolve('deploy.sh'), join(seed, 'deploy.sh'));
		writeFileSync(join(seed, 'compose.yaml'), 'old-config\n');
		for (const file of ['staged.txt', 'unstaged.txt', 'removed.txt']) writeFileSync(join(seed, file), 'original\n');
		git(seed, 'add', '.');
		git(seed, 'commit', '-m', 'Initial');
		git(seed, 'remote', 'add', 'origin', remote);
		git(seed, 'push', '-u', 'origin', 'main');
		git(folder, 'clone', '-b', 'main', remote, checkout);
		if (scenario === 'success') git(checkout, 'remote', 'rename', 'origin', 'upstream');
		assert.match(
			git(checkout, 'ls-files', '--stage', 'deploy.sh'),
			/^100755 .*\tdeploy\.sh$/,
			'deploy.sh must be tracked and executable',
		);
		const state = join(checkout, '.git/solfroe-deploy');
		const lock = join(checkout, '.git/solfroe-deploy.lock');
		const config = join(state, 'current.yaml');
		const container = join(state, 'container');
		const linked = scenario.startsWith('local-linked-');
		const unrelated = join(folder, 'unrelated');
		if (linked) {
			if (scenario === 'local-linked-state') {
				mkdirSync(unrelated);
				chmodSync(unrelated, 0o755);
				symlinkSync(unrelated, state);
			} else {
				mkdirSync(state);
				writeFileSync(unrelated, 'keep me');
				chmodSync(unrelated, 0o644);
				if (scenario === 'local-linked-config') symlinkSync(unrelated, config);
				else linkSync(unrelated, container);
			}
		}
		if (scenario === 'locked') {
			mkdirSync(lock);
			writeFileSync(join(lock, 'candidate.yaml'), 'another deployment');
		}
		const changedConfig = [
			'local-dirty',
			'local-health-failure',
			'local-unsaved-config',
			'local-stale-config',
			'local-empty-config',
		].includes(scenario);
		if (scenario === 'cached-rollback' || (changedConfig && scenario !== 'local-unsaved-config')) {
			mkdirSync(state, { mode: 0o700 });
			writeFileSync(container, scenario === 'local-stale-config' ? 'other-container\n' : 'previous-container\n', {
				mode: 0o600,
			});
			writeFileSync(
				config,
				scenario === 'local-empty-config' ? '' : 'image: sha256:previous\nRELEASE: old-config\n',
				{ mode: 0o600 },
			);
			// A restrictive umask alone cannot repair permissions on existing state.
			if (scenario !== 'local-health-failure') {
				chmodSync(state, 0o775);
				chmodSync(config, 0o664);
				chmodSync(container, 0o664);
			}
		}
		if (scenario === 'cached-rollback') {
			writeFileSync(join(checkout, 'compose.yaml'), 'failed-config\n');
			git(checkout, 'add', '.');
			git(checkout, 'commit', '-m', 'Earlier failed deployment');
			git(checkout, 'push');
			git(seed, 'pull', '--ff-only');
		}
		writeFileSync(join(seed, 'update.txt'), 'new release\n');
		writeFileSync(join(seed, 'compose.yaml'), 'new-config\n');
		git(seed, 'add', '.');
		git(seed, 'commit', '-m', 'Update');
		git(seed, 'push');
		if (scenario === 'dirty-pull') {
			writeFileSync(join(checkout, 'local.txt'), 'keep me');
			git(checkout, 'config', 'status.showUntrackedFiles', 'no');
		}
		if (scenario === 'local-dirty') {
			writeFileSync(join(checkout, 'local.txt'), 'keep me');
			writeFileSync(join(checkout, 'staged.txt'), 'staged change');
			git(checkout, 'add', 'staged.txt');
			writeFileSync(join(checkout, 'unstaged.txt'), 'unstaged change');
			rmSync(join(checkout, 'removed.txt'));
		}
		if (changedConfig) writeFileSync(join(checkout, 'compose.yaml'), 'new-config\n');
		if (scenario === 'local-detached' || scenario === 'detached-pull') git(checkout, 'checkout', '--detach');
		if (scenario === 'local-unborn') {
			rmSync(join(checkout, '.git'), { recursive: true });
			git(checkout, 'init', '-b', 'main');
		}
		if (scenario === 'diverged') {
			// An unconfigured Git can refuse a divergent pull even without --ff-only.
			git(checkout, 'config', 'pull.rebase', 'false');
			writeFileSync(join(checkout, 'local.txt'), 'local commit');
			git(checkout, 'add', '.');
			git(checkout, 'commit', '-m', 'Local change');
		}
		const log = join(folder, 'docker.log');
		const rejectedPull = ['dirty-pull', 'diverged', 'detached-pull', 'locked'].includes(scenario);
		const statusFailure = scenario.endsWith('status-failure');
		const before = !pull || rejectedPull || statusFailure ? checkoutState(checkout) : null;
		const expectedConfig =
			pull || ['local-dirty', 'local-health-failure'].includes(scenario) ? 'new-config' : 'old-config';
		const run = spawnSync('sh', ['./deploy.sh', ...(pull ? ['--pull'] : [])], {
			cwd: checkout,
			encoding: 'utf8',
			env: {
				...env,
				...(scenario === 'success' ? { DEPLOY_REMOTE: 'upstream' } : {}),
				DEPLOY_LOG: log,
				SCENARIO: scenario,
				EXPECTED_CONFIG: expectedConfig,
			},
		});
		assert.ifError(run.error);
		assert.doesNotMatch(run.stderr, /Unexpected Docker command:/);
		const calls = readFileSync(log, 'utf8');
		const actions = deploymentActions(calls);
		const succeeded = [
			'success',
			'first-deploy',
			'local-clean',
			'local-dirty',
			'local-detached',
			'local-unborn',
		].includes(scenario);
		if (succeeded) assert.equal(run.status, 0, `${scenario}: ${run.stdout}\n${run.stderr}`);
		else {
			assert(run.status > 0, `${scenario}: expected deployment failure`);
			assert.doesNotMatch(calls, / image ls /, `${scenario}: cleanup started after a failure`);
		}

		if (scenario === 'locked') {
			assert.match(run.stderr, /Another deployment is running/);
			assert.equal(readFileSync(join(lock, 'candidate.yaml'), 'utf8'), 'another deployment');
		} else assert(!existsSync(lock), 'Lock was not released');
		if (scenario === 'edit-before-pull' || scenario === 'edit-after-pull') {
			assert.match(run.stderr, /clean checkout/);
			assert.equal(readFileSync(join(checkout, 'local.txt'), 'utf8'), 'keep me\n');
			assert.equal(existsSync(join(checkout, 'update.txt')), scenario === 'edit-after-pull');
			assert.deepEqual(actions, [], 'Built a dirty checkout during --pull');
			continue;
		}
		if (before) assert.deepEqual(checkoutState(checkout), before, `${scenario}: checkout changed`);
		else assert(existsSync(join(checkout, 'update.txt')), 'Remote changes were not pulled');
		if (statusFailure) {
			assert.match(run.stderr, /Cannot inspect checkout/);
			assert.deepEqual(actions, [], 'Built after Git status failed');
			continue;
		}
		if (rejectedPull) {
			if (scenario === 'dirty-pull') assert.match(run.stderr, /clean checkout/);
			if (scenario === 'detached-pull') assert.match(run.stderr, /Check out a branch/);
			if (scenario === 'diverged') assert.match(run.stderr, /fast-forward/i);
			assert.deepEqual(actions, [], `${scenario}: changed the site despite rejecting a pull`);
			continue;
		}
		if (scenario === 'local-dirty' || scenario === 'local-unborn')
			assert.match(calls, /solfroe:[\w-]+-dirty-\d+-\d+ compose build/, 'Uncommitted build lacks a dirty marker');

		if (linked) {
			assert.match(run.stderr, /Unsafe deployment state/);
			assert.deepEqual(actions, [], 'Changed the site with unsafe state');
			if (scenario === 'local-linked-state') {
				assert.equal(statSync(unrelated).mode & 0o777, 0o755);
				assert.deepEqual(readdirSync(unrelated), []);
			} else {
				assert.equal(statSync(unrelated).mode & 0o777, 0o644);
				assert.equal(readFileSync(unrelated, 'utf8'), 'keep me');
			}
			continue;
		}
		assert.equal(statSync(state).mode & 0o777, 0o700, `${scenario}: recovery directory must be private`);
		const replacement = ['build candidate.yaml', 'up candidate.yaml'];
		if (scenario === 'first-deploy-failure') {
			assert.match(run.stderr, /Could not confirm a healthy replacement/);
			assert.deepEqual(actions, replacement, 'A first deployment has no rollback target');
			assert.deepEqual(readdirSync(state), [], 'Saved an unhealthy first deployment');
			continue;
		}
		if (!['local-unsaved-config', 'local-missing-hash'].includes(scenario)) {
			assert.equal(
				statSync(config).mode & 0o777,
				0o600,
				`${scenario}: snapshot may contain private configuration`,
			);
			assert.equal(statSync(container).mode & 0o777, 0o600, `${scenario}: container ID must be private`);
		}
		if (
			['local-unsaved-config', 'local-stale-config', 'local-empty-config', 'local-missing-hash'].includes(
				scenario,
			)
		) {
			assert.match(run.stderr, /No saved configuration matches the running container/);
			assert.deepEqual(actions, [], 'Changed the site without a verified rollback configuration');
			if (scenario === 'local-stale-config') {
				assert.equal(readFileSync(config, 'utf8'), 'image: sha256:previous\nRELEASE: old-config\n');
				assert.equal(readFileSync(container, 'utf8'), 'other-container\n');
			} else if (scenario === 'local-empty-config') {
				assert.equal(readFileSync(config, 'utf8'), '');
			} else assert(!existsSync(config), 'Saved unverified settings for recovery');
			continue;
		}

		const saved = readFileSync(config, 'utf8');
		if (succeeded) {
			const expected = [...replacement, 'image tag sha256:current solfroe:local'];
			if (scenario !== 'first-deploy') expected.push('image rm solfroe:old');
			assert.deepEqual(actions, expected, `${scenario}: unsafe replacement or cleanup`);
			assert.match(
				calls,
				/image ls .*--filter label=com\.solfroe\.app=website /,
				'Cleanup must be limited to site images',
			);
			assert.match(calls, /image ls .*--no-trunc /, 'Cleanup must compare full image IDs');
			assert(saved.includes(`RELEASE: ${expectedConfig}`), 'Saved the wrong configuration');
			const image = calls.match(/^(\S+) compose build /m)[1];
			assert(saved.includes(`image: ${image}\n`), 'Saved configuration must reference the built image');
			assert.equal(readFileSync(container, 'utf8').trim(), 'current-container');
			continue;
		}

		assert(saved.includes('RELEASE: old-config'), 'Recovery configuration overwritten');
		assert(saved.includes('image: sha256:previous'), 'Recovery image lost');
		if (scenario.startsWith('local-image-')) {
			assert.match(run.stderr, /single, taggable image name/);
			assert.deepEqual(actions, [], 'Invalid image settings must stop deployment before the build');
			assert.equal(readFileSync(container, 'utf8').trim(), 'previous-container');
			continue;
		}
		if (scenario === 'build-failure' || scenario.endsWith('-during-build')) {
			if (scenario === 'commit-during-build') assert.match(run.stderr, /revision changed/);
			if (scenario === 'edit-during-build') {
				assert.match(run.stderr, /clean checkout/);
				assert.equal(readFileSync(join(checkout, 'local.txt'), 'utf8'), 'keep me\n');
			}
			if (scenario === 'branch-during-build') {
				assert.match(run.stderr, /branch changed/);
				assert.equal(git(checkout, 'branch', '--show-current'), 'other');
			}
			assert.deepEqual(actions, ['build candidate.yaml'], 'Build failure must leave the running site untouched');
			assert.equal(readFileSync(container, 'utf8').trim(), 'previous-container');
			continue;
		}

		const rollback = [...replacement, 'up previous.yaml'];
		if (scenario.startsWith('interrupted')) assert.equal(run.status, 143);
		if (scenario === 'missing-container' || scenario === 'extra-container')
			assert.match(run.stderr, /Expected one running site container/);
		if (scenario === 'stale-container') assert.match(run.stderr, /not running the expected image/);
		if (scenario === 'rollback-failure' || scenario === 'missing-restored-container') {
			assert.deepEqual(actions, rollback, 'Failed rollback must not tag images or run cleanup');
			assert.match(run.stderr, /Automatic rollback failed; recovery configuration: .*current\.yaml/);
			assert.equal(readFileSync(container, 'utf8').trim(), 'previous-container');
		} else {
			assert.deepEqual(
				actions,
				[...rollback, 'image tag sha256:previous solfroe:local'],
				`${scenario}: incorrect recovery order`,
			);
			assert.equal(readFileSync(container, 'utf8').trim(), 'restored-container');
		}
	}
	console.log(
		'Passed: simulated working-file deployments, opt-in pulls, image tagging, verified rollback configuration, scoped cleanup, and real Git work preservation.',
	);
} finally {
	rmSync(root, { recursive: true, force: true });
}
