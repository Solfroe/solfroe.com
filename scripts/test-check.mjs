import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { checkOutput, checkSite } from './check.mjs';
import { siteBaseURL } from './config.mjs';

const temp = mkdtempSync(join(tmpdir(), 'solfroe-check-'));
try {
	const checks = join(temp, 'checks');
	mkdirSync(checks);
	const checkFile = join(checks, 'index.html');
	writeFileSync(
		checkFile,
		'<h2 id="café">Heading</h2><span id="more">More</span><a href="#caf%C3%A9" aria-labelledby="more café">Link</a>',
	);
	checkSite(checks);
	writeFileSync(
		join(checks, 'a&b.html'),
		'<h2 id="part&quot;one">Heading</h2><button aria-controls="part&#34;one">Jump</button>',
	);
	writeFileSync(
		checkFile,
		'<a href="a&amp;b.html#part%22one">Named entity</a><a href="a&#x26;b.html#part%22one">Numeric entity</a>',
	);
	checkSite(checks);
	const tag = join(checks, 'c#');
	mkdirSync(tag);
	writeFileSync(join(tag, 'index.html'), '<h1 id="main">C#</h1><a href="#main">Skip</a><img src="logo.png">');
	writeFileSync(join(tag, 'logo.png'), 'image');
	writeFileSync(checkFile, '<a href="/c%23/#main">C#</a>');
	checkSite(checks);
	mkdirSync(join(checks, 'css'));
	for (const [html, expected] of [
		['<a href="#missing">Broken fragment</a>', /missing fragment/],
		['<a href="/c%23/#missing">Broken tag fragment</a>', /missing fragment/],
		['<a href="css/">Directory without a page</a>', /missing index/],
		['<img src="missing.png">', /broken asset or link/],
		['<meta property="og:image" content="/missing.png">', /broken asset or link/],
		['<meta name="twitter:image" content="/missing.png">', /broken asset or link/],
		['<h2 id="duplicate"></h2><h2 id="duplicate"></h2>', /duplicate id/],
		['<button aria-controls="missing">Contents</button>', /missing accessible control target/],
		['<p id="a" aria-labelledby="a missing">Label</p>', /missing accessible control target missing/],
		['<p id="a" aria-describedby="missing a">Description</p>', /missing accessible control target missing/],
		['<script type="application/ld+json">{invalid}</script>', SyntaxError],
	]) {
		writeFileSync(checkFile, html);
		assert.throws(() => checkSite(checks), expected);
	}
	writeFileSync(checkFile, '<link rel="stylesheet" href="css/site.css">');
	const css = join(checks, 'css/site.css');
	writeFileSync(css, 'body { background: url(../image.png); }');
	assert.throws(() => checkSite(checks), /broken asset or link/);
	writeFileSync(join(checks, 'image.png'), 'image');
	checkSite(checks);
	writeFileSync(
		css,
		'/* url(unused.png) */ body { content: "url(text.png)"; background: URL("../my image(1).png"); }',
	);
	assert.throws(() => checkSite(checks), /broken asset or link \.\.\/my image\(1\)\.png/);
	writeFileSync(join(checks, 'my image(1).png'), 'image');
	checkSite(checks);
	const originalURL = process.env.SITE_BASE_URL;
	try {
		process.env.SITE_BASE_URL = 'https://alternate.example/';
		assert.equal(siteBaseURL().href, process.env.SITE_BASE_URL);
		writeFileSync(css, 'body { background: url(https://external.example/remote-only.png); }');
		checkSite(checks);
		writeFileSync(checkFile, '<a href="https://alternate.example/missing">Broken absolute link</a>');
		assert.throws(() => checkSite(checks), /broken asset or link/);
		process.env.SITE_BASE_URL = 'http://[::1]:1313';
		assert.equal(siteBaseURL().href, 'http://[::1]:1313/');
		for (const url of [
			'https://example.test/subpath/',
			'https://example.test/subpath/..',
			'https://example.test:99999/',
			'file:///tmp/',
			'http:example.test',
			'https://example.test/?',
			'https://example.test/#',
			'https://example.test/?q=1',
			'https://example.test/#hash',
			'https://user:pass@example.test/',
		]) {
			process.env.SITE_BASE_URL = url;
			assert.throws(siteBaseURL, /must be an HTTP\(S\) origin/);
		}
	} finally {
		if (originalURL === undefined) delete process.env.SITE_BASE_URL;
		else process.env.SITE_BASE_URL = originalURL;
	}

	const site = join(temp, 'dist');
	const home = join(site, 'index.html');
	const ids = ['computers', 'science', 'philosophy', 'other-things'];
	const anchors = ids.map((id) => `<h2 id="${id}"></h2>`).join('');
	function checkRequiredRoutes(routes) {
		for (const route of routes) {
			const file = join(site, route);
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, file === home ? anchors : '');
		}
		checkOutput(site);
		for (const route of routes) {
			const file = join(site, route);
			const original = readFileSync(file);
			rmSync(file);
			assert.throws(() => checkOutput(site), { message: `Missing route ${route}` });
			writeFileSync(file, original);
		}
	}
	checkRequiredRoutes(['index.html', '404.html', 'rss.xml', 'sitemap.xml', 'robots.txt']);
	for (const id of ids) {
		writeFileSync(home, anchors.replace(`id="${id}"`, ''));
		assert.throws(() => checkOutput(site), { message: `Missing homepage anchor ${id}` });
	}
	writeFileSync(home, anchors);
	for (const route of ['writing', 'tags']) {
		mkdirSync(join(site, route));
		assert.throws(() => checkOutput(site), /Empty writing route/);
		rmSync(join(site, route), { recursive: true });
	}
	mkdirSync(join(site, 'writing'));
	writeFileSync(home, `${anchors}<a href="/writing/">Writing</a>`);
	assert.throws(() => checkOutput(site), /missing index for \/writing\//);
	writeFileSync(join(site, 'writing/index.html'), '');
	checkRequiredRoutes([
		'writing/posts/index.html',
		'writing/essays/index.html',
		'tags/index.html',
		'writing/rss.xml',
		'writing/posts/rss.xml',
		'writing/essays/rss.xml',
	]);
	const build = spawnSync(process.execPath, [resolve('scripts/build.mjs')], {
		cwd: temp,
		env: { ...process.env, SITE_BASE_URL: 'https://example.test/subpath/', HUGO_BIN: join(temp, 'must-not-start') },
		encoding: 'utf8',
	});
	assert.ifError(build.error);
	assert.equal(build.status, 1);
	assert.match(build.stderr, /must be an HTTP\(S\) origin/);
	assert(existsSync(home), 'An invalid base URL must not erase the existing build');
	checkOutput(site);
	console.log('Passed: output routes, links, fragments, metadata, accessible targets, and base URL validation.');
} finally {
	rmSync(temp, { recursive: true, force: true });
}
