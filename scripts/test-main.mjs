import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { Element, timers } from './test-helpers.mjs';

const init = readFileSync('assets/js/theme-init.js', 'utf8');
const main = readFileSync('assets/js/main.js', 'utf8');
for (const stored of [null, 'light', 'dark', 'invalid', 'unavailable']) {
	const root = { dataset: {} };
	const toggle = new Element();
	toggle.hidden = true;
	const system = new Element();
	system.matches = true;
	const window = new Element();
	const button = new Element();
	button.hidden = true;
	button.dataset = { copy: 'Solfroe' };
	const fallback = new Element();
	button.parentElement = { querySelector: () => fallback };
	const notice = new Element();
	const heading = {
		scrollIntoView() {},
		focus() {
			this.focused = true;
		},
	};
	let copied;
	let clipboardFails = false;
	let saved;
	const clock = timers();
	const context = {
		document: {
			documentElement: root,
			querySelector: (selector) => ({ '.theme-toggle': toggle, '.notice': notice })[selector],
			querySelectorAll: () => [button],
			getElementById: (id) => (id === 'café' ? heading : null),
		},
		window,
		matchMedia: () => system,
		localStorage: {
			getItem() {
				if (stored === 'unavailable') throw new Error('Storage unavailable');
				return stored;
			},
			setItem(key, value) {
				if (stored === 'unavailable') throw new Error('Storage unavailable');
				saved = [key, value];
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
	runInNewContext(init, context);
	assert.equal(root.dataset.theme, stored === 'light' ? 'light' : 'dark');
	runInNewContext(main, context);
	assert.equal(toggle.hidden, false);
	assert.equal(heading.focused, true, 'Encoded fragments must receive focus');
	system.matches = false;
	system.emit('change');
	assert.equal(root.dataset.theme, stored === 'dark' ? 'dark' : 'light');
	toggle.emit('click');
	const manual = root.dataset.theme;
	assert.equal(manual, stored === 'dark' ? 'light' : 'dark');
	assert.equal(toggle.attributes['aria-checked'], String(manual === 'dark'));
	if (stored !== 'unavailable') assert.deepEqual(saved, ['theme', manual]);
	system.matches = manual !== 'dark';
	system.emit('change');
	assert.equal(root.dataset.theme, manual, 'System changes must preserve a manual choice');
	window.emit('storage', { key: 'other', newValue: 'light' });
	assert.equal(root.dataset.theme, manual, 'Unrelated storage changes must be ignored');
	for (const choice of ['light', 'dark', null, 'invalid']) {
		window.emit('storage', { key: 'theme', newValue: choice });
		assert.equal(
			root.dataset.theme,
			['light', 'dark'].includes(choice) ? choice : system.matches ? 'dark' : 'light',
		);
	}
	window.emit('storage', { key: 'theme', newValue: system.matches ? 'light' : 'dark' });
	window.emit('storage', { key: null, newValue: null });
	assert.equal(root.dataset.themeChoice, 'system', 'Clearing storage must restore the system preference');
	assert.equal(root.dataset.theme, system.matches ? 'dark' : 'light');
	if (stored === null) {
		context.location.hash = '#%invalid';
		window.emit('hashchange');
		assert.equal(fallback.hidden, true);
		assert.equal(button.hidden, false, 'The clipboard control must become visible with JavaScript');
		await button.emit('click');
		assert.equal(copied, 'Solfroe');
		assert.equal(notice.textContent, 'Discord username copied.');
		assert(notice.classes.has('visible'));
		clock.flush();
		assert(!notice.classes.has('visible'));
		clipboardFails = true;
		await button.emit('click');
		assert.equal(fallback.hidden, false, 'Clipboard failures must reveal the selectable username');
		assert.equal(notice.textContent, 'Select the username to copy it.');
	}
}
console.log(
	'Passed: theme initialization, system/manual preferences, cross-tab sync, fragments, and clipboard fallback.',
);
