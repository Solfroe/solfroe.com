import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { checkSite } from './check.mjs';
import { siteBaseURL } from './config.mjs';

const temp = mkdtempSync(join(tmpdir(), 'solfroe-check-'));
try {
	const checks = join(temp, 'checks');
	mkdirSync(checks);
	const checkFile = join(checks, 'index.html');
	writeFileSync(checkFile, '<h2 id="café">Heading</h2><a href="#caf%C3%A9">Link</a>');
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
	for (const [html, expected] of [
		['<a href="#missing">Broken fragment</a>', /missing fragment/],
		['<img src="missing.png">', /broken asset or link/],
		['<meta property="og:image" content="/missing.png">', /broken asset or link/],
		['<meta name="twitter:image" content="/missing.png">', /broken asset or link/],
		['<h2 id="duplicate"></h2><h2 id="duplicate"></h2>', /duplicate id/],
		['<button aria-controls="missing">Contents</button>', /missing accessible control target/],
		['<script type="application/ld+json">{invalid}</script>', SyntaxError],
	]) {
		writeFileSync(checkFile, html);
		assert.throws(() => checkSite(checks), expected);
	}
	mkdirSync(join(checks, 'css'));
	writeFileSync(checkFile, '<link rel="stylesheet" href="css/site.css">');
	const css = join(checks, 'css/site.css');
	writeFileSync(css, 'body { background: url(../image.png); }');
	assert.throws(() => checkSite(checks), /broken asset or link/);
	writeFileSync(join(checks, 'image.png'), 'image');
	checkSite(checks);
	writeFileSync(css, 'body { background: url(https://external.example/image.png); }');
	checkSite(checks);
	const originalURL = process.env.SITE_BASE_URL;
	try {
		process.env.SITE_BASE_URL = 'https://alternate.example/';
		assert.equal(siteBaseURL().href, process.env.SITE_BASE_URL);
		writeFileSync(checkFile, '<a href="https://alternate.example/missing">Broken absolute link</a>');
		assert.throws(() => checkSite(checks), /broken asset or link/);
		for (const url of [
			'https://example.test/subpath/',
			'file:///tmp/',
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
	console.log('Passed: output links, fragments, metadata, accessible targets, and base URL validation.');
} finally {
	rmSync(temp, { recursive: true, force: true });
}
