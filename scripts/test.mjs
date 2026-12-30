import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { checkOutput, checkSite } from './check.mjs';
import { siteBaseURL } from './config.mjs';
import { hrefs, one, select } from './test-helpers.mjs';
import { checkDescriptions, checkDraftPreview, checkWriting } from './test-writing.mjs';

const sha256 = (bytes) => new Bun.CryptoHasher('sha256').update(bytes).digest('base64');
const temp = mkdtempSync(join(tmpdir(), 'solfroe-test-'));
try {
	function copyIndexes(renderArchives = true) {
		for (const section of ['', 'writing', 'writing/posts', 'writing/essays', 'tags']) {
			const directory = join(temp, 'content', section);
			mkdirSync(directory, { recursive: true });
			const suppression =
				section === 'tags'
					? 'cascade:\n  build:\n    render: never\n    list: never\n'
					: 'build:\n  render: never\n  list: never\n';
			const source = readFileSync(join('content', section, '_index.md'), 'utf8');
			// Preview disabled routes with the site's actual frontmatter.
			writeFileSync(join(directory, '_index.md'), renderArchives ? source.replace(suppression, '') : source);
		}
	}
	copyIndexes();
	for (const fixture of ['math', 'post', 'tagged-post'])
		cpSync(`tests/fixtures/${fixture}.md`, join(temp, `content/writing/${fixture}-test.md`));
	for (const [name, headings] of Object.entries({
		'one-section': '# An in-body title\n\n## One section\n\n#### A minor heading',
		'two-sections': '## First section\n\n### Second section',
		'abstract-only': '',
		'abstract-and-section': '## One section',
	})) {
		const abstract = name.startsWith('abstract-') ? 'abstract: A short abstract with \\(x\\).\n' : '';
		writeFileSync(
			join(temp, `content/writing/${name}.md`),
			`---\ntitle: ${name}\ndate: 2026-01-01\nformat: post\n${abstract}---\n${headings}\n`,
		);
	}
	const out = join(temp, 'out');
	const read = (path) => readFileSync(join(out, path), 'utf8');
	const origin = siteBaseURL();
	function runHugo(...args) {
		rmSync(out, { recursive: true, force: true });
		const result = spawnSync(
			process.env.HUGO_BIN || 'hugo',
			['--contentDir', join(temp, 'content'), '--destination', out, '--baseURL', origin.href, ...args],
			{ encoding: 'utf8' },
		);
		if (result.error) throw result.error;
		return result;
	}
	function build(...args) {
		const result = runHugo(...args);
		assert.equal(result.status, 0, result.stdout + result.stderr);
	}
	build();
	checkOutput(out);
	checkWriting(out);
	const page = read('writing/math-test/index.html');
	const assets = select(page, 'script[src], link[href^="/css/"]');
	assert.equal(assets.length, 4, 'Expected the site stylesheet and three article scripts');
	for (const { attributes } of assets) {
		const path = attributes.src ?? attributes.href;
		const hash = sha256(readFileSync(join(out, path)));
		assert.equal(
			attributes.integrity?.replaceAll('&#43;', '+'),
			`sha256-${hash}`,
			`Incorrect integrity for ${path}`,
		);
	}
	const abstractOnly = read('writing/abstract-only/index.html');
	one(abstractOnly, '.abstract .katex-mathml math');
	one(abstractOnly, 'link[rel="stylesheet"][href="/vendor/katex/katex.min.css"]');
	one(page, 'link[rel="stylesheet"][href="/vendor/katex/katex.min.css"]');
	one(page, '.article-prose p .katex-mathml math');
	assert.equal(
		select(page, '.math-display .katex-mathml math').length,
		4,
		'Both block delimiters and both numbered equations must produce MathML',
	);
	for (const [id, number] of [
		['entropy', 1],
		['mass', 2],
	]) {
		const target = `#eq-${id}`;
		one(page, `${target} [aria-label="Equation ${number}"] .katex-mathml math`);
		assert.equal(one(page, `${target} .equation-number[href="${target}"]`).text.trim(), `(${number})`);
		assert.equal(one(page, `.article-prose p a[href="${target}"]`).text, `equation (${number})`);
	}
	assert(!page.includes('>Published'), 'Publication label should not appear');
	assert(!page.includes('>Updated'), 'Update label should not appear');
	assert(page.includes('January 1, 2026'), 'Published date missing');
	assert(page.includes('“quoted”'), 'Smart quotes missing');
	assert(
		page.includes('writer’s') || page.includes('writer&rsquo;s') || page.includes('writer&#8217;s'),
		'Smart apostrophe missing',
	);
	assert(
		page.includes('<code>&quot;code&quot;</code>') ||
			page.includes('<code>&#34;code&#34;</code>') ||
			page.includes('<code>"code"</code>'),
		'Code quotes changed: ' + page.match(/<code>[\s\S]*?<\/code>/g),
	);
	assert(!page.includes('katex.min.js'), 'Math should require no client JavaScript');
	const home = read('index.html');
	assert.equal(select(home, 'details, nav nav, .writing-list, .contents-reopen').length, 0);
	assert.deepEqual(hrefs(home, '.biography:not([hidden]) nav[aria-label="On this page"] a'), [
		'#computers',
		'#science',
		'#philosophy',
		'#other-things',
	]);
	assert.equal(one(home, '.intro a[href="/writing/"]').text, 'some of my writing');
	assert.equal(one(home, '.site-name a[href="/"]').text, 'Ishmaam Khan');
	one(home, 'button.theme-toggle[role="switch"][hidden]');
	const root = { dataset: {} };
	runInNewContext(one(home, 'head script:not([src]):not([type])').text, {
		document: { documentElement: root },
		localStorage: { getItem: () => 'dark' },
		matchMedia: () => ({ matches: false }),
	});
	assert.equal(root.dataset.theme, 'dark', 'The built page must apply the saved theme before first paint');
	const copy = one(home, 'button[data-copy][hidden]').attributes['data-copy'];
	assert(copy && one(home, '.discord-fallback:not([hidden])').text.includes(copy), 'No-JS username missing');
	one(home, 'script[src^="/js/main."][defer]');
	assert(!home.includes('/js/contents.'), 'Homepage should not load article navigation');

	const preview = one(home, 'meta[property="og:image"]').attributes.content;
	assert.equal(new URL(preview).origin, origin.origin, 'Social previews require an absolute URL');
	assert.equal(one(page, 'meta[property="og:image"]').attributes.content, preview);
	assert.equal(one(home, 'meta[name="twitter:image"]').attributes.content, preview);
	const alt = one(home, 'meta[property="og:image:alt"]').attributes.content;
	assert(alt?.trim(), 'Social previews need an image description');
	assert.equal(one(home, 'meta[name="twitter:image:alt"]').attributes.content, alt);
	for (const dimension of ['width', 'height'])
		assert.equal(one(home, `meta[property="og:image:${dimension}"]`).attributes.content, '300');
	// Normalize PNG encoding. Check Earth's position visually before updating these crop snapshots.
	for (const [url, size, expected] of [
		[preview, 300, 'RpplBbZIinqTu0dTOv+TkprpLNRWvd6D6zKQpzyMNN0='],
		[
			one(home, 'link[rel="icon"][sizes="64x64"]').attributes.href,
			64,
			'1NSa+h4B5SXbkWDsFqZE7BK9bbbpToHjeuuA5+Faj9w=',
		],
		[
			one(home, 'link[rel="apple-touch-icon"][sizes="180x180"]').attributes.href,
			180,
			'rMJafVXOWoJ2KH6LX1kFBM2n3o83wV6MrCIe9wUYAvk=',
		],
	]) {
		const image = new URL(url, origin);
		assert.equal(image.origin, origin.origin);
		const photo = new Bun.Image(Bun.file(join(out, image.pathname)));
		const metadata = await photo.metadata();
		assert.deepEqual([metadata.format, metadata.width, metadata.height], ['png', size, size], url);
		assert.equal(sha256(await photo.png().bytes()), expected, `Review the ${size}px Pale Blue Dot crop`);
	}
	for (const [html, type, path] of [
		[home, 'Person', '/'],
		[page, 'BlogPosting', '/writing/math-test/'],
	]) {
		const data = JSON.parse(one(html, 'script[type="application/ld+json"]').text);
		assert.equal(data['@type'], type);
		assert.equal(data.url, new URL(path, origin).href);
	}

	for (const [name, targets] of [
		['one-section', []],
		['two-sections', ['#first-section', '#second-section']],
		['abstract-only', []],
		['abstract-and-section', ['#abstract', '#one-section']],
		['math-test', ['#abstract', '#inline-and-block-math', '#references']],
	]) {
		const article = read(`writing/${name}/index.html`);
		const expected = targets.length ? 1 : 0;
		for (const selector of [
			'body.has-contents',
			'.article-contents',
			'.contents-reopen',
			'script[src^="/js/contents."]',
		])
			assert.equal(select(article, selector).length, expected, `${name}: inconsistent Contents for ${selector}`);
		assert.equal(select(article, 'details[open]').length, 0, 'Inline Contents must start collapsed');
		if (!expected) continue;
		const summary = one(article, 'details.article-contents > summary[aria-controls="article-navigation"]');
		assert.equal(summary.text.trim(), 'Contents');
		assert.equal(one(article, '.contents-heading[hidden] > span').text.trim(), 'Contents');
		one(article, '.publication button.contents-reopen[hidden][aria-controls="article-navigation"]');
		one(article, '.contents-heading[hidden] button.contents-close[aria-label="Close contents"]');
		assert.deepEqual(hrefs(article, '#article-navigation nav a'), targets);
		for (const target of targets) one(article, `${target}[tabindex="-1"]`);
		if (targets.includes('#abstract')) assert.equal(one(article, 'nav a[href="#abstract"]').text, 'Abstract');
	}
	const postFixture = read('writing/post-test/index.html');
	assert(!postFixture.includes('/js/contents.'), 'Unsectioned article loads unused navigation');
	assert(postFixture.includes('An italic subtitle for a post'), 'Post subtitle missing');
	one(postFixture, '.article-prose p .katex-mathml math');
	assert.equal(one(postFixture, '#eq-order .equation-number').text.trim(), '(1)', 'Numbering restarts per article');
	for (const [article, count] of [
		[page, 1],
		[postFixture, 2],
	]) {
		const references = select(article, 'sup[id] > a.footnote-ref');
		assert.equal(references.length, count);
		const note = one(article, '.footnotes li[id]').attributes.id;
		for (const ref of references) assert.equal(ref.attributes.href, `#${note}`);
		const targets = select(article, 'sup[id]').map(({ attributes }) => `#${attributes.id}`);
		assert.equal(targets.length, count);
		assert.deepEqual(
			hrefs(article, '.footnotes a.footnote-backref'),
			targets,
			'Each reference needs its own return link',
		);
		one(article, 'script[src^="/js/footnotes."]');
	}
	assert(postFixture.includes('A second paragraph'), 'Multi-paragraph footnote missing');
	assert(!home.includes('/js/footnotes.'), 'Homepage loads unused footnote script');
	const post = read('writing/tagged-post-test/index.html');
	assert(!post.includes('/js/footnotes.'), 'Article without notes loads previews');
	assert(!post.includes('katex.min.css'), 'Non-math post loads math assets');
	const rss = read('writing/rss.xml');
	const introduction = Bun.XML.parse(rss).rss.channel.description;
	assert(introduction?.trim(), 'Writing introduction missing');
	assert(rss.includes('A “quoted” title'), 'RSS typography inconsistent');
	assert(rss.includes('<title>Code &amp; tools</title>'), 'RSS titles must escape XML characters');
	assert(rss.includes('<description>Tools &amp; code for a small project.</description>'));
	assert(rss.includes('Inline math also works in posts: E = mc^2.'), 'RSS summaries should include math once');
	assert(rss.includes('Literal code: *stars*.'), 'RSS must not render inline code as Markdown');
	assert(rss.includes('z&lt;w See equation (1).'), 'RSS must escape the equation and keep its reference');
	assert(rss.includes('An in-body title One section A minor heading'), 'RSS headings should be plain text');
	assert(page.includes('<pre><code class="language-js">'), 'Fenced code should use plain semantic markup');
	assert(!page.includes('class="chroma"'), 'Unused syntax-token markup should not be generated');
	for (const [license, upstream] of [
		['licenses/cc0.txt', 'LICENSE'],
		['licenses/katex.txt', 'node_modules/katex/LICENSE'],
		['licenses/newsreader.txt', 'node_modules/@fontsource-variable/newsreader/LICENSE'],
	]) {
		const expected = readFileSync(upstream);
		for (const dir of ['static', out])
			assert.deepEqual(readFileSync(join(dir, license)), expected, `Outdated license: ${license}`);
	}
	const writingIndex = join(temp, 'content/writing/_index.md');
	const originalWriting = readFileSync(writingIndex, 'utf8');
	const changedDescription = 'Notes & ideas about writing.';
	writeFileSync(writingIndex, originalWriting.replace(/^description:.*$/m, `description: "${changedDescription}"`));
	build();
	checkDescriptions(out, changedDescription);
	assert.equal(read('index.html'), home, 'Writing changes must not alter the homepage');
	writeFileSync(writingIndex, originalWriting);
	const invalidFile = join(temp, 'content/writing/invalid.md');
	for (const format of ['', 'format: typo\n']) {
		writeFileSync(invalidFile, `---\ntitle: Invalid\ndate: 2026-01-01\n${format}---\nText.\n`);
		const invalid = runHugo();
		assert.notEqual(invalid.status, 0, 'Invalid writing format must fail the build');
		assert((invalid.stdout + invalid.stderr).includes('format must be post or essay'));
	}
	writeFileSync(invalidFile, '---\ntitle: Unlinked\ndate: 2026-01-01\nformat: post\n---\n## \\(x\\)\n');
	const unlinked = runHugo('--minify');
	assert.notEqual(unlinked.status, 0, 'A heading without a fragment target must fail the build');
	assert.match(unlinked.stdout + unlinked.stderr, /heading needs an explicit ID.*invalid\.md/);
	rmSync(invalidFile);
	const draft = join(temp, 'content/writing/draft.md');
	cpSync('tests/fixtures/draft.md', draft);
	build();
	assert(!existsSync(join(out, 'writing/draft/index.html')), 'Draft leaked into the production build');
	assert(!existsSync(join(out, 'tags/draft-only/index.html')), 'Draft-only tag leaked into production');
	assert(!read('tags/index.html').includes('#draft-only'));
	for (const path of [
		'writing/index.html',
		'writing/posts/index.html',
		'tags/programming/index.html',
		'sitemap.xml',
		'rss.xml',
		'writing/rss.xml',
		'writing/posts/rss.xml',
	])
		assert(!read(path).includes('/writing/draft/'), `Draft leaked into ${path}`);
	build('--buildDrafts');
	assert(existsSync(join(out, 'writing/draft/index.html')), 'Draft preview omitted draft content');
	checkOutput(out);
	checkDraftPreview(out);
	rmSync(join(temp, 'content/writing/math-test.md'));
	build();
	const emptyEssays = read('writing/essays/index.html');
	assert(emptyEssays.includes('No essays yet.'), 'Empty essay archive missing');
	assert(emptyEssays.includes('/writing/essays/rss.xml'), 'Empty essay archive lost its feed');
	assert(!read('writing/essays/rss.xml').includes('<item>'));
	for (const name of readdirSync(join(temp, 'content/writing')))
		if (name.endsWith('.md') && name !== '_index.md') rmSync(join(temp, 'content/writing', name));
	build();
	checkSite(out);
	assert(read('writing/index.html').includes('No writing yet.'));
	assert(read('tags/index.html').includes('No tags yet.'));
	assert(!read('index.html').includes('some of my writing'));
	assert(!read('rss.xml').includes('<item>'));
	cpSync('tests/fixtures/draft.md', draft);
	build('--buildDrafts');
	assert(!read('index.html').includes('some of my writing'), 'Draft-only invitation');
	copyIndexes(false);
	build('--buildDrafts');
	checkSite(out);
	const standalone = read('writing/draft/index.html');
	assert(standalone.includes('Draft text.') && standalone.includes('#draft-only'));
	assert(!standalone.includes('href=""'), 'Disabled archives must not produce empty links');
	assert(!existsSync(join(out, 'tags')), 'Draft preview exposed disabled tag routes');
	rmSync(draft);
	build();
	checkOutput(out);
	const sitemap = read('sitemap.xml');
	for (const route of ['writing', 'tags']) assert(!sitemap.includes(`/${route}/`));
	assert(!read('index.html').includes('some of my writing'));
	const disabledFeed = Bun.XML.parse(read('rss.xml')).rss.channel;
	assert.equal(disabledFeed.description, introduction, 'Disabling archives must preserve the feed introduction');
	assert.equal(disabledFeed.item, undefined);
	copyIndexes();
	writeFileSync(
		join(temp, 'content/writing/local-date.md'),
		'---\ntitle: Local date\ndate: 2026-09-20\nformat: post\n---\nA date without a time or offset.\n',
	);
	for (const [clock, published] of [
		['2026-09-19T17:59:59Z', false],
		['2026-09-19T18:00:00Z', true],
		['2026-09-19T18:00:01Z', true],
	]) {
		build('--clock', clock);
		const articlePath = join(out, 'writing/local-date/index.html');
		assert.equal(existsSync(articlePath), published, 'Plain dates must use the site timezone');
		assert.equal(read('sitemap.xml').includes('/writing/local-date/'), published, 'Sitemap publication differs');
		assert.equal(
			read('index.html').includes('some of my writing'),
			published,
			'Homepage invitation must depend on published writing',
		);
		for (const path of [
			'writing/index.html',
			'writing/posts/index.html',
			'rss.xml',
			'writing/rss.xml',
			'writing/posts/rss.xml',
		]) {
			const output = read(path);
			assert.equal(output.includes('/writing/local-date/'), published, `${path}: local publication date differs`);
			if (published && path.endsWith('.xml'))
				assert.match(
					output,
					/<pubDate>Sun, 20 Sep 2026 00:00:00 (?:\+|&#43;)0600<\/pubDate>/,
					'RSS timezone differs',
				);
		}
		if (published) {
			const article = readFileSync(articlePath, 'utf8');
			assert(article.includes('<time datetime="2026-09-20">September 20, 2026</time>'));
		}
	}
	// The essay displaces one post in the combined feeds, but must not consume a slot in the posts feed.
	cpSync('tests/fixtures/math.md', join(temp, 'content/writing/essay.md'));
	const posts = ['local-date'];
	for (let day = 30; day >= 1; day--) {
		const name = `post-${day}`;
		posts.push(name);
		writeFileSync(
			join(temp, `content/writing/${name}.md`),
			`---\ntitle: ${name}\ndate: 2025-01-${String(day).padStart(2, '0')}\nformat: post\n---\nText.\n`,
		);
	}
	build('--clock', '2026-09-20T00:00:00Z');
	const combined = ['local-date', 'essay', ...posts.slice(1)];
	for (const [path, names] of [
		['rss.xml', combined],
		['writing/rss.xml', combined],
		['writing/posts/rss.xml', posts],
	]) {
		const items = Bun.XML.parse(read(path)).rss.channel.item;
		assert.deepEqual(
			items.map((item) => item.link),
			names.slice(0, 30).map((name) => new URL(`/writing/${name}/`, origin).href),
			`${path} must contain the newest 30 matching articles`,
		);
	}
	console.log(
		'Passed: writing archives, tags, drafts, empty states, math, equations, typography, dates, timezone, subtitles, biography, RSS, and conditional assets.',
	);
} finally {
	rmSync(temp, { recursive: true, force: true });
}
