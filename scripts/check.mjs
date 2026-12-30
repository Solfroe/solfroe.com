import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { siteBaseURL } from './config.mjs';

const namedEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

// HTMLRewriter exposes raw attributes; decode the entities Hugo emits before
// resolving URLs, fragment IDs, and accessible control targets.
function attribute(element, name) {
	return element.getAttribute(name)?.replace(/&(amp|lt|gt|quot|apos|#(?:[xX][0-9a-fA-F]+|[0-9]+));/g, (_, entity) => {
		if (entity[0] !== '#') return namedEntities[entity];
		const hex = entity[1].toLowerCase() === 'x';
		return String.fromCodePoint(parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10));
	});
}

function walk(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		return entry.isDirectory() ? walk(path) : [path];
	});
}

function* cssLinks(file) {
	// Skip comments and string literals. Quoted URLs can contain whitespace and parentheses.
	const tokens = /\/\*[\s\S]*?\*\/|"[^"]*"|'[^']*'|\burl\(\s*(?:"([^"]+)"|'([^']+)'|([^\s"')]+))\s*\)/gi;
	for (const [, double, single, bare] of readFileSync(file, 'utf8').matchAll(tokens)) {
		const url = double ?? single ?? bare;
		if (url) yield url;
	}
}

export function checkSite(directory = 'dist') {
	const files = new Set(walk(directory));
	const pages = new Map();
	for (const file of files) {
		if (!file.endsWith('.html')) continue;
		const html = readFileSync(file, 'utf8');
		const page = { ids: new Set(), links: [], controls: [], structuredData: [] };
		new HTMLRewriter()
			.on('*', {
				element(element) {
					const id = attribute(element, 'id');
					if (id) {
						assert(!page.ids.has(id), `${file}: duplicate id ${id}`);
						page.ids.add(id);
					}
					for (const name of ['src', 'href']) {
						const value = attribute(element, name);
						if (value) page.links.push(value);
					}
					if (
						element.tagName === 'meta' &&
						['og:image', 'twitter:image'].includes(
							attribute(element, 'property') || attribute(element, 'name'),
						)
					) {
						const value = attribute(element, 'content');
						if (value) page.links.push(value);
					}
					for (const name of ['aria-controls', 'aria-labelledby', 'aria-describedby']) {
						const value = attribute(element, name);
						if (value) page.controls.push(...value.trim().split(/\s+/));
					}
				},
			})
			.on('script[type="application/ld+json"]', {
				element() {
					page.structuredData.push('');
				},
				text(chunk) {
					page.structuredData[page.structuredData.length - 1] += chunk.text;
				},
			})
			.transform(html);
		for (const json of page.structuredData) JSON.parse(json);
		for (const id of page.controls) assert(page.ids.has(id), `${file}: missing accessible control target ${id}`);
		pages.set(file, page);
	}
	const origin = siteBaseURL();
	function checkLinks(file, links) {
		// A generated directory such as "c#" is a path segment, not a URL fragment.
		const base = new URL(relative(directory, file).split(sep).map(encodeURIComponent).join('/'), origin);
		for (const value of links) {
			const url = new URL(value, base);
			if (url.origin !== origin.origin) continue;
			const path = join(directory, decodeURIComponent(url.pathname));
			const target = files.has(path) ? path : join(path, 'index.html');
			if (!files.has(target)) {
				assert(existsSync(path), `${file}: broken asset or link ${value}`);
				assert.fail(`${file}: missing index for ${value}`);
			}
			if (url.hash && pages.has(target)) {
				const id = decodeURIComponent(url.hash.slice(1));
				assert(pages.get(target).ids.has(id), `${file}: missing fragment ${value}`);
			}
		}
	}
	for (const [file, page] of pages) checkLinks(file, page.links);
	for (const file of files) if (file.endsWith('.css')) checkLinks(file, cssLinks(file));
	return pages;
}

export function checkOutput(directory = 'dist') {
	const pages = checkSite(directory);
	for (const route of ['index.html', '404.html', 'rss.xml', 'sitemap.xml', 'robots.txt'])
		assert(existsSync(join(directory, route)), `Missing route ${route}`);
	const hasWriting = pages.get(join(directory, 'index.html')).links.includes('/writing/');
	if (hasWriting) {
		for (const route of [
			'writing/index.html',
			'writing/posts/index.html',
			'writing/essays/index.html',
			'tags/index.html',
			'writing/rss.xml',
			'writing/posts/rss.xml',
			'writing/essays/rss.xml',
		])
			assert(existsSync(join(directory, route)), `Missing route ${route}`);
	} else {
		for (const route of ['writing', 'tags'])
			assert(!existsSync(join(directory, route)), `Empty writing route should be unavailable: ${route}`);
	}
	for (const id of ['computers', 'science', 'philosophy', 'other-things'])
		assert(pages.get(join(directory, 'index.html')).ids.has(id), `Missing homepage anchor ${id}`);
	return pages;
}

if (import.meta.main) {
	const pages = checkOutput();
	console.log(`Checked ${pages.size} HTML pages, links, fragments, control targets, CSS assets, and JSON-LD.`);
}
