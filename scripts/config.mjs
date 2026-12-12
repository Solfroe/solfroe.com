import { readFileSync } from 'node:fs';

export function siteBaseURL() {
	const { baseURL } = Bun.TOML.parse(readFileSync(new URL('../hugo.toml', import.meta.url), 'utf8'));
	const value = process.env.SITE_BASE_URL || baseURL;
	// Check the supplied origin before URL normalization hides dot segments or empty delimiters.
	if (!/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(value) || !URL.canParse(value))
		throw new Error(
			'SITE_BASE_URL/baseURL must be an HTTP(S) origin without a subpath, query, fragment, or credentials.',
		);
	return new URL(value);
}
