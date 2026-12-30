import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
const { values } = parseArgs({
	options: {
		host: { type: 'string', default: '127.0.0.1' },
		port: { type: 'string', default: process.env.DEV_PORT || '1313' },
		drafts: { type: 'boolean', default: false },
	},
});
// Hugo parses a leading zero as octal. Use the same decimal port for the listener and the base URL.
const port = Number(values.port);
if (!/^\d+$/.test(values.port) || port < 1 || port > 65535) {
	console.error('Preview port must be a decimal integer from 1 to 65535.');
	process.exit(1);
}
const server = spawn(
	process.env.HUGO_BIN || 'hugo',
	[
		'server',
		'--renderToMemory',
		'--bind',
		values.host,
		'--port',
		String(port),
		'--baseURL',
		`http://localhost:${port}/`,
		'--appendPort=false',
		'--disableLiveReload',
		'--disableFastRender',
		...(values.drafts ? ['--buildDrafts'] : []),
	],
	{ stdio: 'inherit' },
);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('error', (error) => {
	console.error(`Unable to start Hugo: ${error.message}`);
	process.exit(1);
});
server.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
