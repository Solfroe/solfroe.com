import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { siteBaseURL } from './config.mjs';
import { hrefs, one, select } from './test-helpers.mjs';

export function checkDescriptions(directory, expected) {
	const read = (path) => readFileSync(join(directory, path), 'utf8');
	const rendered =
		expected === undefined
			? one(read('writing/index.html'), '.writing-introduction').text
			: expected.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
	for (const path of ['writing/', 'writing/posts/', 'writing/essays/']) {
		const html = read(`${path}index.html`);
		assert.equal(one(html, '.writing-introduction').text, rendered, `${path}: visible introduction differs`);
		for (const selector of ['meta[name="description"]', 'meta[property="og:description"]'])
			assert.equal(one(html, selector).attributes.content, rendered, `${path}: preview description differs`);
	}
	for (const path of ['', 'writing/', 'writing/posts/', 'writing/essays/']) {
		const feed = read(`${path}rss.xml`);
		const channel = feed.split('<item>')[0];
		assert(channel.includes(`<description>${rendered}</description>`), `${path || '/'}: feed description differs`);
	}
}

export function checkDraftPreview(directory) {
	const read = (path) => readFileSync(join(directory, path, 'index.html'), 'utf8');
	for (const path of ['writing/draft', 'writing', 'tags/draft-only']) {
		const html = read(path);
		assert(html.includes('katex-mathml') && html.includes('katex.min.css'), `${path}: unstyled frontmatter math`);
		assert.equal(select(html, 'a a').length, 0, `${path}: title or heading links must not nest`);
	}
	const preview = read('writing/draft');
	const title = 'A draft about E=mc^2 and \\(code\\)';
	one(preview, '.article-intro h1 a[href="https://example.com/"]');
	assert.equal(select(preview, '.article-intro h1 .katex-mathml math').length, 2);
	one(preview, '.abstract .katex-mathml math');
	assert.equal(one(preview, 'title').text, `${title} · Ishmaam Khan`);
	assert.equal(JSON.parse(one(preview, 'script[type="application/ld+json"]').text).headline, title);
	assert(readFileSync(join(directory, 'rss.xml'), 'utf8').includes(`<title>${title}</title>`));
	one(preview, 'nav a[href="#energy"]');
	one(preview, '#energy > a.heading-link[href="#energy"]');
	assert.equal(one(preview, '#sources > a.heading-link').attributes.href, '#sources');
	assert.equal(select(preview, '#sources > sup > a.footnote-ref').length, 1);
	assert(!read('').includes('katex.min.css'), 'Math leaked onto home');
	assert(read('tags/draft-only').includes('/writing/draft/'), 'Draft tag preview missing');
}

export function checkWriting(directory) {
	const read = (path) => readFileSync(join(directory, path), 'utf8');
	const entries = (html) => hrefs(html, '.writing-entry h2 a');
	const all = read('writing/index.html');
	const posts = read('writing/posts/index.html');
	const essays = read('writing/essays/index.html');
	const topic = read('tags/programming/index.html');
	const node = read('tags/nodejs/index.html');
	const post = read('writing/tagged-post-test/index.html');
	const essay = read('writing/math-test/index.html');
	const untagged = read('writing/post-test/index.html');
	const home = read('index.html');
	const tags = read('tags/index.html');
	checkDescriptions(directory);
	const writing = entries(all);
	assert.equal(writing.length, 7, 'Writing archive must list every published article');
	assert.equal(new Set(writing).size, writing.length, 'Archive entries must not repeat');
	assert.equal(writing[0], '/writing/post-test/', 'Newest writing should appear first');
	assert.equal(writing.at(-1), '/writing/tagged-post-test/', 'Publication date must determine order, not lastmod');
	assert.deepEqual(
		entries(posts),
		writing.filter((path) => path !== '/writing/math-test/'),
	);
	assert.deepEqual(entries(essays), ['/writing/math-test/']);
	assert.deepEqual(
		entries(topic),
		['/writing/math-test/', '/writing/tagged-post-test/'],
		'Tags must include both formats',
	);
	assert.deepEqual(entries(node), ['/writing/tagged-post-test/'], 'Unrelated articles leaked into a tag');
	assert.deepEqual(entries(read('tags/mathematics/index.html')), ['/writing/math-test/']);
	const origin = siteBaseURL();
	for (const [path, html, label] of [
		['', home, 'Writing'],
		['writing/', all, 'Writing'],
		['writing/posts/', posts, 'Posts'],
		['writing/essays/', essays, 'Essays'],
	]) {
		if (path) {
			assert.equal(one(html, 'main h1').text, 'My Writing');
			assert.equal(one(html, '.rss-link').attributes.href, `/${path}rss.xml`);
		}
		const feedURL = new URL(`${path}rss.xml`, origin).href;
		const alternate = one(html, 'link[rel="alternate"][type="application/rss+xml"]').attributes;
		assert.equal(alternate.href, feedURL);
		assert.equal(alternate.title, `Ishmaam Khan — ${label}`);
		const { channel } = Bun.XML.parse(read(`${path}rss.xml`)).rss;
		assert.equal(channel.title, alternate.title);
		assert.equal(channel.link, new URL(path, origin).href, 'Feed must link to its archive');
		assert.equal(channel['atom:link']['@href'], feedURL);
		// Bun returns a single object for a one-item feed.
		const items = [channel.item ?? []].flat();
		const urls = (path ? entries(html) : writing).map((href) => new URL(href, origin).href);
		for (const field of ['link', 'guid'])
			assert.deepEqual(
				items.map((item) => item[field]),
				urls,
				`${feedURL}: wrong ${field} selection or order`,
			);
	}
	const filters = ['/writing/', '/writing/posts/', '/writing/essays/', '/tags/'];
	for (const [path, html] of [
		['writing/', all],
		['writing/posts/', posts],
		['writing/essays/', essays],
		['tags/programming/', topic],
		['tags/', tags],
	]) {
		assert.equal(one(html, 'link[rel="canonical"]').attributes.href, new URL(path, origin).href);
		assert(!html.includes('http-equiv="refresh"'), 'Archives must not redirect');
		assert(!html.includes('noindex'), 'Production archives must be indexable');
		assert.deepEqual(hrefs(html, '.writing-filters a'), filters, `${path}: incorrect archive navigation`);
		const active = select(html, '.writing-filters [aria-current]');
		assert.deepEqual(
			active.map(({ attributes }) => [attributes.href, attributes['aria-current']]),
			filters.includes(`/${path}`) ? [[`/${path}`, 'page']] : [],
			`${path}: incorrect active filter`,
		);
		assert.equal(select(html, '.article-contents').length, 0, 'Archives should not have article Contents');
	}
	assert.equal(one(topic, 'main h1').text, 'Writing tagged #programming');
	assert.equal(
		one(topic, 'meta[name="description"]').attributes.content,
		'Posts and essays tagged #programming by Ishmaam Khan.',
	);
	assert(!existsSync(join(directory, 'tags/programming/rss.xml')), 'Tag feeds were not requested');
	assert(!existsSync(join(directory, 'tags/rss.xml')), 'Tag index should not generate a feed');
	assert(!existsSync(join(directory, 'categories')), 'Unused categories should not be generated');
	assert.equal(one(tags, 'main h1').text, 'Tags');
	assert.deepEqual(
		select(tags, '.tag-index a').map(({ text }) => text),
		['#mathematics', '#nodejs', '#programming'],
	);
	assert.deepEqual(hrefs(tags, '.tag-index a'), ['/tags/mathematics/', '/tags/nodejs/', '/tags/programming/']);
	for (const html of [all, posts, essays, topic, node]) {
		const paths = entries(html);
		const dates = select(html, '.writing-metadata time');
		assert.equal(dates.length, paths.length, 'Every list entry needs a publication date');
		for (const [index, path] of paths.entries()) {
			const article = read(`${path.slice(1)}index.html`);
			assert.deepEqual(dates[index], one(article, '.publication time'), 'List and article dates differ');
		}
	}
	assert.equal(one(node, '.writing-metadata time').text, 'January 2, 2024', 'Lists must not use lastmod');
	const data = JSON.parse(one(post, 'script[type="application/ld+json"]').text);
	assert.equal(data.datePublished, '2024-01-02T00:00:00+06:00', 'Use the original publication time');
	assert.equal(
		one(essays, '.writing-entry p').text,
		one(essay, 'meta[name="description"]').attributes.content,
		'List and preview descriptions must agree',
	);
	assert.equal(select(posts, '.writing-entry p').length, 1, 'Missing descriptions must not become excerpts');
	for (const article of [post, essay, untagged]) {
		assert.equal(select(article, 'a[href="/writing/"]').length, 1, 'Article should have one archive link');
		assert.equal(one(article, '.article-intro > a.all-writing[href="/writing/"]').text, '← All writing');
		const intro = select(article, '.article-intro > a.all-writing, .article-intro > h1');
		assert.deepEqual(
			intro.map(({ tag }) => tag),
			['a', 'h1'],
			'Return link must precede the title',
		);
	}
	assert.equal(select(untagged, '.tags').length, 0, 'Untagged articles must not have an empty tag row');
	assert.deepEqual(
		select(post, '.article-intro .tags a').map(({ text }) => text),
		['#programming', '#nodejs'],
	);
	assert.deepEqual(hrefs(post, '.article-intro .tags a'), ['/tags/programming/', '/tags/nodejs/']);
	assert.deepEqual(hrefs(essay, '.article-intro .tags a'), ['/tags/programming/', '/tags/mathematics/']);
	assert.deepEqual(hrefs(essays, '.writing-entry .tags a'), ['/tags/programming/', '/tags/mathematics/']);
	assert.equal(one(essay, '.article-intro .subtitle em').text, 'careful');
	const metadata = select(essay, '.article-intro .subtitle, .article-intro .tags, .article-intro .publication');
	assert.deepEqual(
		metadata.map(({ attributes }) => attributes.class),
		['subtitle', 'tags', 'publication'],
	);
}
