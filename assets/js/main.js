(() => {
	const root = document.documentElement;
	const toggle = document.querySelector('.theme-toggle');
	const system = matchMedia('(prefers-color-scheme: dark)');
	function setTheme(choice) {
		root.dataset.themeChoice = ['light', 'dark'].includes(choice) ? choice : 'system';
		const theme = root.dataset.themeChoice === 'system' ? (system.matches ? 'dark' : 'light') : choice;
		root.dataset.theme = theme;
		toggle.setAttribute('aria-checked', String(theme === 'dark'));
	}
	if (toggle) {
		toggle.hidden = false;
		setTheme(root.dataset.themeChoice);
		toggle.addEventListener('click', () => {
			const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
			setTheme(theme);
			try {
				localStorage.setItem('theme', theme);
			} catch {}
		});
		system.addEventListener('change', () => {
			if (root.dataset.themeChoice === 'system') setTheme('system');
		});
		window.addEventListener('storage', (event) => {
			if (event.key !== 'theme' && event.key !== null) return;
			setTheme(event.newValue);
		});
	}
	function fragmentTarget(hash = location.hash) {
		let id;
		try {
			id = decodeURIComponent(hash.slice(1));
		} catch {
			return;
		}
		return id ? document.getElementById(id) : null;
	}
	function focusFragment() {
		const target = fragmentTarget();
		if (!target) return;
		requestAnimationFrame(() => {
			target.scrollIntoView({ block: 'start' });
			target.focus({ preventScroll: true });
		});
	}
	window.addEventListener('hashchange', focusFragment);
	if (location.hash) focusFragment();
	const notice = document.querySelector('.notice');
	let timer;
	document.querySelectorAll('[data-copy]').forEach((button) => {
		const fallback = button.parentElement.querySelector('.discord-fallback');
		button.hidden = false;
		fallback.hidden = true;
		button.addEventListener('click', async () => {
			try {
				await navigator.clipboard.writeText(button.dataset.copy);
				notice.textContent = 'Discord username copied.';
			} catch {
				fallback.hidden = false;
				notice.textContent = 'Select the username to copy it.';
			}
			clearTimeout(timer);
			notice.classList.add('visible');
			timer = setTimeout(() => notice.classList.remove('visible'), 3000);
		});
	});
})();
