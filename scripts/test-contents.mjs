import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { Element as BaseElement } from './test-helpers.mjs';

function mount(wide) {
	const page = {};
	class Element extends BaseElement {
		open = false;
		focus(options) {
			page.focused = this;
			assert(options?.preventScroll, 'Moving focus must not scroll the article');
		}
	}

	const contents = new Element();
	const reopen = new Element();
	const close = new Element();
	const title = new Element();
	reopen.hidden = true;
	title.hidden = true;
	const summary = new Element();
	const media = new Element();
	media.matches = wide;
	const links = [new Element(), new Element()];
	const ids = ['café', 'conclusion'];
	links.forEach((link, i) => {
		link.hash = `#${encodeURIComponent(ids[i])}`;
		link.closest = (selector) => (selector === 'nav a' ? link : null);
	});
	const headings = links.map(() => new Element());
	headings.forEach((heading, i) => {
		heading.getBoundingClientRect = () => ({ top: 200 + i * 500 - window.scrollY });
	});
	contents.querySelector = (selector) =>
		({ '.contents-close': close, '.contents-heading': title, summary })[selector];
	contents.querySelectorAll = (selector) => (selector === 'nav a' ? links : []);
	const window = new Element();
	window.innerHeight = 800;
	window.scrollY = 200;
	const root = { scrollHeight: 1600 };
	const frames = [];
	runInNewContext(readFileSync('assets/js/contents.js', 'utf8'), {
		document: {
			documentElement: root,
			querySelector: (selector) =>
				({ '.article-contents': contents, '.contents-reopen': reopen, ':target': page.target })[selector],
			getElementById: (id) => headings[ids.indexOf(id)] ?? null,
		},
		window,
		matchMedia: (query) => {
			assert.equal(query, '(min-width: 64rem)');
			return media;
		},
		requestAnimationFrame: (fn) => frames.push(fn),
	});
	function clickSummary() {
		// The browser toggles the native details element after an uncancelled summary click.
		let prevented = false;
		summary.emit('click', { preventDefault: () => (prevented = true) });
		if (!prevented) contents.open = !contents.open;
	}
	return { page, contents, clickSummary, reopen, close, title, media, links, headings, window, root, frames };
}

const preventDefault = () => assert.fail('Section links must preserve native fragment navigation');
const mobile = mount(false);
assert(!mobile.contents.open && mobile.reopen.hidden && mobile.title.hidden, 'Mobile Contents must start collapsed');
mobile.clickSummary();
assert(mobile.contents.open);
mobile.contents.emit('click', { target: mobile.links[0], preventDefault });
assert(!mobile.contents.open, 'Section navigation must work before the first resize');

const { page, contents, clickSummary, reopen, close, title, media, links, headings, window, root, frames } =
	mount(true);
assert(contents.open && contents.classes.has('sidebar') && !title.hidden && reopen.hidden);
assert.equal(links[0].attributes['aria-current'], 'location');
media.matches = false;
media.emit('change');
assert.equal(contents.open, false);
assert.equal(reopen.hidden, true);
assert.equal(title.hidden, true);
media.matches = true;
media.emit('change');
assert(contents.open && contents.classes.has('sidebar') && !title.hidden && reopen.hidden);
assert.equal(reopen.attributes['aria-expanded'], 'true');
close.emit('click');
assert(!contents.open && !reopen.hidden && page.focused === reopen);
assert.equal(reopen.attributes['aria-expanded'], 'false');
reopen.emit('click');
assert(contents.open && reopen.hidden && page.focused === close);
contents.emit('keydown', { key: 'Tab' });
assert(contents.open, 'Tab must allow navigation within Contents');
contents.emit('keydown', { key: 'Escape' });
assert(!contents.open && !reopen.hidden, 'Escape must close the sidebar');
reopen.emit('click');
contents.emit('click', { target: links[1], preventDefault });
assert(contents.open, 'Desktop section navigation must leave the sidebar visible');
assert.equal(page.focused, headings[1]);
close.emit('click');
media.matches = false;
media.emit('change');
assert(!contents.open && reopen.hidden && title.hidden);
assert(!contents.classes.has('sidebar'));
for (const open of [true, false, true]) {
	clickSummary();
	assert.equal(contents.open, open, 'The mobile summary must toggle Contents once per click');
}
media.matches = true;
media.emit('change');
assert(!contents.open, 'Resizing must preserve the desktop closed choice');
media.matches = false;
media.emit('change');
assert(contents.open, 'Resizing must preserve the mobile open choice');
for (const modifier of [
	{ ctrlKey: true },
	{ metaKey: true },
	{ shiftKey: true },
	{ altKey: true },
	{ button: 1 },
	{ defaultPrevented: true },
]) {
	const before = page.focused;
	contents.emit('click', { ...modifier, target: links[0], preventDefault });
	assert(contents.open, 'Modified navigation must not change the current disclosure');
	assert.equal(page.focused, before, 'Modified navigation must not move focus in the current page');
}
contents.emit('click', { target: links[0], preventDefault });
assert(!contents.open, 'Mobile section navigation should collapse the disclosure');
assert.equal(page.focused, headings[0]);
assert.equal(links[0].attributes['aria-current'], 'location');
assert.equal(links[1].attributes['aria-current'], undefined);
window.scrollY = 700;
window.emit('scroll');
window.emit('scroll');
assert.equal(frames.length, 1, 'Scroll updates must share one animation frame');
frames.shift()();
assert.equal(links[0].attributes['aria-current'], undefined);
assert.equal(links[1].attributes['aria-current'], 'location');
window.scrollY = 0;
page.target = headings[1];
window.emit('resize');
assert(
	links.every((link) => !link.attributes['aria-current']),
	'No section is current above the first heading',
);
// The target is still below the reading position at the last available scroll offset.
root.scrollHeight = window.innerHeight + 200;
window.scrollY = 200;
window.emit('scroll');
assert.equal(frames.length, 1, 'Later scrolls must schedule another update');
frames.shift()();
assert.equal(links[1].attributes['aria-current'], 'location');
assert.equal(links[0].attributes['aria-current'], undefined);
root.scrollHeight = window.innerHeight;
window.scrollY = 0;
page.target = headings[0];
window.emit('hashchange');
assert.equal(links[0].attributes['aria-current'], 'location');
page.target = headings[1];
window.emit('hashchange');
assert.equal(links[1].attributes['aria-current'], 'location', 'A short page may not scroll on section selection');
page.target = null;
window.emit('hashchange');
assert(
	links.every((link) => !link.attributes['aria-current']),
	'Clearing the fragment must clear its highlight',
);
console.log(
	'Passed: contents defaults, close/reopen, focus, responsive state, section navigation, and current section.',
);
