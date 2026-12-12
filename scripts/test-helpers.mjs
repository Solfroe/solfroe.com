import assert from 'node:assert/strict';

export function select(html, selector) {
	const matches = [];
	new HTMLRewriter()
		.on(selector, {
			element(element) {
				matches.push({ tag: element.tagName, attributes: Object.fromEntries(element.attributes), text: '' });
			},
			text(chunk) {
				matches.at(-1).text += chunk.text;
			},
		})
		.transform(html);
	return matches;
}

export function one(html, selector) {
	const matches = select(html, selector);
	assert.equal(matches.length, 1, `Expected one ${selector}`);
	return matches[0];
}

export function hrefs(html, selector) {
	return select(html, selector).map(({ attributes }) => attributes.href);
}

export class Element {
	listeners = {};
	attributes = {};
	hidden = false;
	classes = new Set();
	classList = {
		add: (name) => this.classes.add(name),
		remove: (name) => this.classes.delete(name),
		toggle: (name, enabled) => (enabled ? this.classes.add(name) : this.classes.delete(name)),
	};
	addEventListener(name, listener) {
		(this.listeners[name] ??= []).push(listener);
	}
	emit(name, event = {}) {
		return Promise.all((this.listeners[name] || []).map((listener) => listener({ button: 0, ...event })));
	}
	setAttribute(name, value) {
		this.attributes[name] = String(value);
	}
	removeAttribute(name) {
		delete this.attributes[name];
	}
}

export function timers() {
	const pending = new Map();
	let now = 0;
	let next = 0;
	return {
		setTimeout(callback, delay = 0) {
			pending.set(++next, { callback, due: now + delay });
			return next;
		},
		clearTimeout(id) {
			pending.delete(id);
		},
		advance(ms) {
			now += ms;
			for (const [id, { callback, due }] of pending) {
				if (due > now) continue;
				pending.delete(id);
				callback();
			}
		},
	};
}
