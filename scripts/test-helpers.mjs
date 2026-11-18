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
		this.attributes[name] = value;
	}
	removeAttribute(name) {
		delete this.attributes[name];
	}
}

export function timers() {
	const pending = new Map();
	let next = 0;
	return {
		setTimeout(callback) {
			pending.set(++next, callback);
			return next;
		},
		clearTimeout(id) {
			pending.delete(id);
		},
		flush() {
			const callbacks = [...pending.values()];
			pending.clear();
			for (const callback of callbacks) callback();
		},
	};
}
