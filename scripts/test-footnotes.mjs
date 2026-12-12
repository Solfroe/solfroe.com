import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { Element as BaseElement, timers } from './test-helpers.mjs';

let focused;
class Element extends BaseElement {
	children = [];
	style = {};
	offsetWidth = 240;
	offsetHeight = 160;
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
const reference = new Element();
reference.hash = '#fn:1';
reference.textContent = '1';
let keyboard = false;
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
	link.setAttribute('id', 'source');
	const backref = new Element();
	const childNodes = deep ? [link, backref] : [];
	backref.remove = () => childNodes.pop();
	return {
		childNodes,
		querySelectorAll: (selector) => ({ '[id]': [link], '.footnote-backref': [backref] })[selector] ?? [],
	};
};
const preview = new Element();
const elsewhere = new Element();
const document = new Element();
Object.defineProperty(document, 'activeElement', { get: () => focused });
document.querySelectorAll = (selector) => (selector === '.footnote-ref' ? [reference] : []);
document.createElement = () => preview;
document.getElementById = (id) => (id === 'fn:1' ? note : null);
document.body = { append() {} };
const window = new Element();
const clock = timers();
runInNewContext(readFileSync('assets/js/footnotes.js', 'utf8'), {
	document,
	window,
	innerWidth: 1000,
	innerHeight: 800,
	...clock,
});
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
assert.equal(preview.attributes.role, 'note');
assert.equal(preview.attributes['aria-label'], 'Footnote 1');
assert.equal(superscript.nextElementSibling, preview, 'Preview links must follow the reference in tab order');
assert.equal(preview.children.length, 1, 'The preview must omit the endnote backlink');
assert.equal(preview.children[0].attributes.id, undefined, 'Cloned content must not duplicate IDs');
assert.equal(preview.style.left, '744px');
assert.equal(preview.style.top, '562px');
// Tabbing to a reference can focus it before the browser scrolls it into view.
reference.getBoundingClientRect = () => ({ left: 100, top: 900, bottom: 920 });
window.emit('scroll');
assert(preview.hidden, 'An offscreen reference must not leave a floating preview');
reference.getBoundingClientRect = () => ({ left: 100, top: 100, bottom: 120 });
window.emit('scroll');
assert(!preview.hidden, 'Keyboard focus must keep the preview available after scrolling');
assert.equal(preview.style.top, '128px');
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
reference.emit('click');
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
window.emit('scroll');
assert(preview.hidden, 'Scrolling must dismiss a hover-only preview');
console.log('Passed: simulated footnote focus restoration, dismissal, touch fallback, and viewport positioning.');
