import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { Element as BaseElement, timers } from './test-helpers.mjs';

let focused;
class Element extends BaseElement {
	children = [];
	style = {
		setProperty(name, value) {
			this[name] = value;
		},
	};
	offsetWidth = 240;
	height = 160;
	get offsetHeight() {
		const space = this.style['--preview-space'];
		return space?.endsWith('px') ? Math.min(this.height, parseFloat(space)) : this.height;
	}
	replaceChildren(...children) {
		this.children = children;
	}
	contains(element) {
		return this.children.includes(element);
	}
	focus(options) {
		if (focused === this) return;
		focused?.emit('blur');
		if (preview.contains(focused)) preview.emit('focusout');
		focused = this;
		this.focusOptions = options;
		this.emit('focus');
		if (preview.contains(this)) preview.emit('focusin');
	}
}
let keyboard = false;
function footnote(number) {
	const reference = new Element();
	reference.hash = `#fn:${number}`;
	reference.textContent = String(number);
	reference.matches = (selector) => keyboard && selector === ':focus-visible';
	reference.getBoundingClientRect = () => ({ left: 960, top: 730, bottom: 750 });
	const superscript = new Element();
	superscript.after = (element) => {
		superscript.nextElementSibling = element;
	};
	reference.closest = (selector) => (selector === 'sup' ? superscript : null);
	const note = new Element();
	note.cloneNode = (deep) => {
		const link = new Element();
		link.textContent = `Source ${number}`;
		link.setAttribute('id', `source-${number}`);
		const backref = new Element();
		const childNodes = deep ? [link, backref] : [];
		backref.remove = () => childNodes.pop();
		return {
			childNodes,
			querySelectorAll: (selector) => ({ '[id]': [link], '.footnote-backref': [backref] })[selector] ?? [],
		};
	};
	return { reference, superscript, note };
}
const { reference, superscript, note } = footnote(1);
const second = footnote(2);
const preview = new Element();
const elsewhere = new Element();
const document = new Element();
Object.defineProperty(document, 'activeElement', { get: () => focused });
document.querySelectorAll = (selector) => (selector === '.footnote-ref' ? [reference, second.reference] : []);
document.createElement = () => preview;
document.getElementById = (id) => ({ 'fn:1': note, 'fn:2': second.note })[id] ?? null;
document.body = { append() {} };
const window = new Element();
const clock = timers();
const context = {
	document,
	window,
	innerWidth: 1000,
	innerHeight: 800,
	...clock,
};
runInNewContext(readFileSync('assets/js/footnotes.js', 'utf8'), context);
assert(preview.hidden);
assert.equal(superscript.tabIndex, -1);
assert.equal(note.tabIndex, -1);
reference.emit('pointerenter', { pointerType: 'touch' });
reference.focus();
assert(preview.hidden, 'Touch should retain native endnote navigation');
elsewhere.focus();
keyboard = true;
reference.focus();
assert(!preview.hidden && reference.attributes['aria-controls'] === 'footnote-preview');
assert.equal(preview.id, reference.attributes['aria-controls']);
assert.equal(preview.className, 'footnote-preview');
assert.equal(preview.attributes.role, 'note');
assert.equal(preview.attributes['aria-label'], 'Footnote 1');
assert.equal(superscript.nextElementSibling, preview, 'Preview links must follow the reference in tab order');
assert.equal(preview.children.length, 1, 'The preview must omit the endnote backlink');
assert.equal(preview.children[0].attributes.id, undefined, 'Cloned content must not duplicate IDs');
assert.equal(preview.style.left, '744px');
assert.equal(preview.style.top, '562px');
// Tabbing to a reference can focus it before the browser scrolls it into view.
for (const top of [900, -20]) {
	reference.getBoundingClientRect = () => ({ left: 100, top, bottom: top + 20 });
	window.emit('scroll');
	assert(preview.hidden, 'An offscreen reference must not leave a floating preview');
	reference.getBoundingClientRect = () => ({ left: 0, top: 100, bottom: 120 });
	window.emit('scroll');
	assert(!preview.hidden, 'Keyboard focus must keep the preview available after scrolling');
}
assert.equal(preview.style.left, '16px');
assert.equal(preview.style.top, '128px');
// A tall note must leave its reference clickable even when it fits on neither side.
context.innerHeight = 500;
reference.getBoundingClientRect = () => ({ left: 100, top: 256, bottom: 276 });
preview.height = 320;
window.emit('scroll');
assert.equal(preview.offsetHeight, 232);
assert.equal(preview.style.top, '16px');
context.innerHeight = 800;
window.emit('scroll');
assert.equal(preview.offsetHeight, 320);
assert.equal(preview.style.top, '284px');
preview.children[0].focus();
window.emit('scroll');
assert(!preview.hidden, 'Scrolling must not hide the focused preview');
window.emit('resize');
assert(preview.hidden && focused === reference, 'Resize must not leave focus in a hidden preview');
assert.equal(reference.focusOptions.preventScroll, true);
assert.equal(reference.attributes['aria-controls'], undefined);
elsewhere.focus();
reference.focus();
preview.children[0].focus();
document.emit('keydown', { key: 'Tab' });
assert(!preview.hidden, 'Tab must allow navigation within the preview');
document.emit('keydown', { key: 'Escape' });
assert(preview.hidden && focused === reference, 'Escape must return focus to the reference');
elsewhere.focus();
reference.focus();
elsewhere.focus();
window.emit('resize');
assert(preview.hidden && focused === elsewhere, 'Closing must not steal unrelated focus');
for (const enterPreview of [false, true]) {
	reference.focus();
	if (enterPreview) preview.children[0].focus();
	clock.advance(500);
	assert(!preview.hidden, 'The preview must stay open while keyboard focus is inside');
	elsewhere.focus();
	clock.advance(500);
	assert(preview.hidden, 'Leaving the reference or preview must dismiss it');
}
reference.focus();
reference.emit('click', { preventDefault: () => assert.fail('Preserve native endnote navigation') });
assert(preview.hidden, 'Endnote navigation must close the preview');
elsewhere.focus();
reference.emit('pointerenter', { pointerType: 'mouse' });
reference.emit('pointerleave');
clock.advance(50);
preview.emit('pointerenter');
clock.advance(500);
assert(!preview.hidden, 'Moving into the preview must cancel delayed dismissal');
preview.emit('pointerleave');
clock.advance(500);
assert(preview.hidden, 'Leaving the reference and preview must dismiss after the delay');
reference.emit('pointerenter', { pointerType: 'mouse' });
reference.emit('pointerleave');
clock.advance(500);
assert(preview.hidden, 'Leaving the reference alone must dismiss the preview');
reference.emit('pointerenter', { pointerType: 'mouse' });
reference.emit('pointerleave');
second.reference.emit('pointerenter', { pointerType: 'mouse' });
clock.advance(500);
assert(!preview.hidden, 'The previous reference must not close the new preview');
assert.equal(reference.attributes['aria-controls'], undefined);
assert.equal(second.reference.attributes['aria-controls'], preview.id);
assert.equal(second.superscript.nextElementSibling, preview);
assert.equal(preview.attributes['aria-label'], 'Footnote 2');
assert.equal(preview.children[0].textContent, 'Source 2');
window.emit('scroll');
assert(preview.hidden, 'Scrolling must dismiss a hover-only preview');
console.log('Passed: simulated footnote focus restoration, dismissal, touch fallback, and viewport positioning.');
