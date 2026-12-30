// Checks the built site, so run `npm run build` first (`npm test` does both).
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

const buildDir = 'build';
const origin = 'https://vis.csail.mit.edu';

// Links that are allowed to have no file in the build.
const ignored = [
	'/favicon.png', // app.html names one, but the repository has never had it
	// Not in this repository; may be hosted separately
	'/covid-story/',
	'/vistext/'
];

const pageOf = (slug: string) => path.join(buildDir, 'pubs', slug, 'index.html');
const slugs = fs
	.readdirSync('src/routes/pubs')
	.filter((file) => file.endsWith('.md'))
	.map((file) => path.basename(file, '.md'));

test('the site is built', () => {
	expect(fs.existsSync(path.join(buildDir, 'index.html')), 'run `npm run build` first').toBe(true);
});

test('every paper has a page', () => {
	expect(slugs.filter((slug) => !fs.existsSync(pageOf(slug)))).toEqual([]);
});

test('internal links and images point to files in the build', () => {
	const pages = ['', 'research', ...slugs.map((slug) => `pubs/${slug}`)];
	const broken = new Set<string>();

	for (const page of pages) {
		const file = path.join(buildDir, page, 'index.html');
		if (!fs.existsSync(file)) continue; // reported by the tests above

		const base = new URL(page ? `/${page}/` : '/', origin);
		const { document } = new JSDOM(fs.readFileSync(file, 'utf8')).window;

		for (const el of document.querySelectorAll('[href], [src]')) {
			const link = el.getAttribute('href') ?? el.getAttribute('src') ?? '';
			if (!link || !URL.canParse(link, base)) continue;

			const url = new URL(link, base);
			if (url.origin !== origin || ignored.includes(url.pathname)) continue;

			const target = path.join(buildDir, decodeURIComponent(url.pathname));
			if (!fs.existsSync(target)) broken.add(`${url.pathname} (on ${base.pathname})`);
		}
	}

	expect([...broken]).toEqual([]);
});
