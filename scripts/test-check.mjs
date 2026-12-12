import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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

	const site = join(temp, 'site');
	mkdirSync(site);
	const home = join(site, 'index.html');
	const anchors = ['computers', 'science', 'philosophy', 'other-things'].map((id) => `<h2 id="${id}"></h2>`).join('');
	for (const route of ['404.html', 'rss.xml', 'robots.txt']) writeFileSync(join(site, route), '');
	writeFileSync(home, anchors);
	assert.throws(() => checkOutput(site), /Missing route sitemap\.xml/);
	writeFileSync(join(site, 'sitemap.xml'), '');
	writeFileSync(home, '');
	assert.throws(() => checkOutput(site), /Missing homepage anchor/);
	writeFileSync(home, anchors);
	checkOutput(site);
	for (const route of ['writing', 'tags']) {
		mkdirSync(join(site, route));
		assert.throws(() => checkOutput(site), /Empty writing route/);
		rmSync(join(site, route), { recursive: true });
	}
	mkdirSync(join(site, 'writing'));
	writeFileSync(join(site, 'writing/index.html'), '');
	writeFileSync(home, `${anchors}<a href="/writing/">Writing</a>`);
	assert.throws(() => checkOutput(site), /Missing route (writing|tags)\//);
	console.log('Passed: output routes, links, fragments, metadata, accessible targets, and base URL validation.');
} finally {
	rmSync(temp, { recursive: true, force: true });
}
