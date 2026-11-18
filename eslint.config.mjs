import js from '@eslint/js';
import importX from 'eslint-plugin-import-x';
import globals from 'globals';

export default [
	{ ignores: ['.agents/**', 'dist/**', 'public/**', 'resources/**'] },
	{
		files: ['assets/js/**/*.js', 'scripts/**/*.mjs', '*.mjs'],
		plugins: { 'import-x': importX },
		rules: {
			...js.configs.recommended.rules,
			'no-empty': ['error', { allowEmptyCatch: true }],
			'import-x/order': [
				'error',
				{
					groups: ['builtin', ['external', 'unknown'], ['internal', 'parent', 'sibling', 'index']],
					pathGroups: [{ pattern: 'bun{,:*}', group: 'builtin' }],
					pathGroupsExcludedImportTypes: ['builtin'],
					alphabetize: { order: 'asc', caseInsensitive: true },
					named: { enabled: true, import: true, export: false, require: false, cjsExports: false },
					'newlines-between': 'always',
					warnOnUnassignedImports: true,
				},
			],
		},
	},
	{
		files: ['assets/js/**/*.js'],
		languageOptions: { sourceType: 'script', globals: globals.browser },
	},
	{
		files: ['scripts/**/*.mjs', '*.mjs'],
		languageOptions: {
			globals: { ...globals.nodeBuiltin, Bun: 'readonly', HTMLRewriter: 'readonly' },
		},
	},
];
