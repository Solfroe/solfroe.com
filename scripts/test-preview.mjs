import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const hugo = process.env.HUGO_BIN || 'hugo';
const temp = mkdtempSync(join(tmpdir(), 'solfroe-preview-'));
try {
	writeFileSync(
		join(temp, 'hugo.toml'),
		"baseURL = 'https://example.test/'\ndisableKinds = ['taxonomy', 'term', 'rss', 'sitemap']\n",
	);
	mkdirSync(join(temp, 'content'));
	mkdirSync(join(temp, 'public'));
	const builtHome = join(temp, 'public/index.html');
	writeFileSync(builtHome, 'Existing build');
	mkdirSync(join(temp, 'layouts/_default'), { recursive: true });
	writeFileSync(join(temp, 'layouts/index.html'), 'Preview homepage {{ site.BaseURL }}');
	writeFileSync(join(temp, 'layouts/_default/single.html'), '{{ .Content }}');
	writeFileSync(join(temp, 'content/draft.md'), '---\ntitle: Draft\ndraft: true\n---\nDraft preview content.\n');
	// Restart without --drafts in the same directory to catch stale preview output.
	for (const drafts of [true, false]) {
		const socket = createServer().listen(0, '127.0.0.1');
		await once(socket, 'listening');
		const { port } = socket.address();
		await new Promise((resolve) => socket.close(resolve));
		// Exercise DEV_PORT on the first start and the CLI override on the second.
		const args = drafts ? ['--drafts'] : ['--port', String(port)];
		const server = spawn(process.execPath, [resolve('scripts/preview.mjs'), ...args], {
			cwd: temp,
			env: {
				...process.env,
				HUGO_BIN: /[\\/]/.test(hugo) ? resolve(hugo) : hugo,
				DEV_PORT: drafts ? String(port) : '0',
			},
			detached: true,
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		const closed = once(server, 'close');
		let output = '';
		server.stdout.on('data', (chunk) => {
			output += chunk;
		});
		server.stderr.on('data', (chunk) => {
			output += chunk;
		});
		try {
			let homepage;
			for (let attempt = 0; attempt < 50; attempt++) {
				assert.equal(server.exitCode ?? server.signalCode, null, output);
				try {
					const response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(500) });
					if (response.ok) homepage = await response.text();
					if (homepage?.includes('Preview homepage')) break;
				} catch {}
				await delay(100);
			}
			assert(
				homepage?.includes(`Preview homepage http://localhost:${port}/`),
				`Unexpected preview: ${homepage}\n${output}`,
			);
			const response = await fetch(`http://127.0.0.1:${port}/draft/`, { signal: AbortSignal.timeout(1000) });
			assert.equal(response.status, drafts ? 200 : 404, 'Draft preview flag was not honored');
			if (drafts) assert((await response.text()).includes('Draft preview content.'));
			assert.equal(readFileSync(builtHome, 'utf8'), 'Existing build', 'Preview overwrote the build');
		} finally {
			// Hugo can keep the pipes open if the wrapper exits without forwarding SIGTERM.
			let timedOut = false;
			const timeout = setTimeout(() => {
				timedOut = true;
				process.kill(-server.pid, 'SIGKILL');
			}, 5000);
			try {
				const running = server.exitCode === null && server.signalCode === null;
				if (running) server.kill('SIGTERM');
				const [code, signal] = await closed;
				assert(!timedOut, `Preview shutdown timed out: ${output}`);
				assert(running, `Preview exited before shutdown: ${output}`);
				assert.equal(code, 0, `Preview failed to shut down cleanly (${signal ?? code}): ${output}`);
			} finally {
				clearTimeout(timeout);
			}
		}
	}
	console.log('Passed: real Hugo preview startup, configurable ports, opt-in drafts, and shutdown.');
} finally {
	rmSync(temp, { recursive: true, force: true });
}
