import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { Element, timers } from './test-helpers.mjs';

const init = readFileSync('assets/js/theme-init.js', 'utf8');
const main = readFileSync('assets/js/main.js', 'utf8');
for (const [stored, systemDark, initial, afterChange] of [
	[null, true, 'dark', 'light'],
	[null, false, 'light', 'dark'],
	['light', true, 'light', 'light'],
	['dark', true, 'dark', 'dark'],
	['dark', false, 'dark', 'dark'],
	['invalid', true, 'dark', 'light'],
	['unavailable', true, 'dark', 'light'],
]) {
	const root = { dataset: {} };
	const toggle = new Element();
	toggle.hidden = true;
	const system = new Element();
	system.matches = systemDark;
	const window = new Element();
	const button = new Element();
	button.hidden = true;
	button.dataset = { copy: 'fixture-user' };
	const fallback = new Element();
	button.parentElement = { querySelector: (selector) => (selector === '.discord-fallback' ? fallback : null) };
	const notice = new Element();
	let scrolled;
	let focused;
	const heading = (id) => ({
		scrollIntoView: () => (scrolled = id),
		focus(options) {
			focused = id;
			assert(options?.preventScroll);
		},
	});
	const targets = { café: heading('café'), science: heading('science') };
	let copied;
	let clipboardFails = false;
	let saved;
	let preference = stored;
	const clock = timers();
	const context = {
		document: {
			documentElement: root,
			querySelector: (selector) => ({ '.theme-toggle': toggle, '.notice': notice })[selector],
			querySelectorAll: (selector) => (selector === '[data-copy]' ? [button] : []),
			getElementById: (id) => targets[id] ?? null,
		},
		window,
		matchMedia(query) {
			assert.equal(query, '(prefers-color-scheme: dark)');
			return system;
		},
		localStorage: {
			getItem(key) {
				if (stored === 'unavailable') throw new Error('Storage unavailable');
				return key === 'theme' ? preference : null;
			},
			setItem(key, value) {
				if (stored === 'unavailable') throw new Error('Storage unavailable');
				saved = [key, value];
				preference = value;
			},
		},
		navigator: {
			clipboard: {
				async writeText(value) {
					if (clipboardFails) throw new Error('Clipboard unavailable');
					copied = value;
				},
			},
		},
		location: { hash: '#caf%C3%A9' },
		requestAnimationFrame: (callback) => callback(),
		...clock,
	};
	function checkTheme(expected) {
		assert.equal(root.dataset.theme, expected);
		assert.equal(toggle.attributes['aria-checked'], String(expected === 'dark'));
	}
	runInNewContext(init, context);
	assert.equal(root.dataset.theme, initial);
	runInNewContext(main, context);
	checkTheme(initial);
	assert.equal(toggle.hidden, false);
	assert.deepEqual([scrolled, focused], ['café', 'café'], 'Encoded fragments must receive focus');
	system.matches = !systemDark;
	system.emit('change');
	checkTheme(afterChange);
	toggle.emit('click');
	const manual = afterChange === 'dark' ? 'light' : 'dark';
	checkTheme(manual);
	if (stored !== 'unavailable') assert.deepEqual(saved, ['theme', manual]);
	system.matches = manual !== 'dark';
	system.emit('change');
	checkTheme(manual);
	window.emit('storage', { key: 'other', newValue: afterChange });
	checkTheme(manual);
	for (const choice of ['light', 'dark', null, 'invalid']) {
		preference = choice;
		window.emit('storage', { key: 'theme', newValue: choice });
		checkTheme(['light', 'dark'].includes(choice) ? choice : system.matches ? 'dark' : 'light');
	}
	preference = system.matches ? 'light' : 'dark';
	window.emit('storage', { key: 'theme', newValue: preference });
	if (stored !== 'unavailable') {
		// Queued events can arrive after another tab has saved a newer choice.
		window.emit('storage', { key: 'theme', newValue: preference === 'dark' ? 'light' : 'dark' });
		checkTheme(preference);
		window.emit('storage', { key: null, newValue: null });
		checkTheme(preference);
	}
	preference = null;
	window.emit('storage', { key: null, newValue: null });
	assert.equal(root.dataset.themeChoice, 'system', 'Clearing storage must restore the system preference');
	checkTheme(system.matches ? 'dark' : 'light');
	if (stored === null && systemDark) {
		context.location.hash = '#science';
		window.emit('hashchange');
		assert.deepEqual([scrolled, focused], ['science', 'science']);
		context.location.hash = '#%invalid';
		window.emit('hashchange');
		assert.deepEqual([scrolled, focused], ['science', 'science']);
		assert.equal(fallback.hidden, true);
		assert.equal(button.hidden, false, 'The clipboard control must become visible with JavaScript');
		await button.emit('click');
		assert.equal(copied, 'fixture-user');
		assert.equal(notice.textContent, 'Discord username copied.');
		assert(notice.classes.has('visible'));
		clock.advance(3500);
		assert(!notice.classes.has('visible'));
		await button.emit('click');
		clock.advance(2000);
		clipboardFails = true;
		await button.emit('click');
		assert.equal(fallback.hidden, false, 'Clipboard failures must reveal the selectable username');
		assert.equal(notice.textContent, 'Select the username to copy it.');
		clock.advance(1500);
		assert(notice.classes.has('visible'), 'An earlier timeout must not hide a newer notice');
		clock.advance(2000);
		assert(!notice.classes.has('visible'));
		await button.emit('click');
		assert(notice.classes.has('visible'), 'A failed copy must show its own notice');
	}
}
console.log(
	'Passed: theme initialization, system/manual preferences, cross-tab sync, fragments, and clipboard fallback.',
);
