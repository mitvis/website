// Checks the frontmatter of every paper in src/routes/pubs against the data files and static assets.
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { describe, expect, test } from 'vitest';

import people from '#lib/data/people.json';
import tags from '#lib/data/tags.json';
import themes from '#lib/data/research_themes.json';
import venues from '#lib/data/venues.json';

const pubsDir = 'src/routes/pubs';
const themeKeys = themes.map((theme) => theme.key);
const slugs = fs
	.readdirSync(pubsDir)
	.filter((file) => file.endsWith('.md'))
	.map((file) => path.basename(file, '.md'));

const unknown = (values: string[] = [], known: string[]) =>
	values.filter((value) => !known.includes(value));
const missing = (files: string[]) => files.filter((file) => !fs.existsSync(path.join('static', file)));

describe.each(slugs)('%s', (slug) => {
	const pub = matter.read(path.join(pubsDir, `${slug}.md`)).data as PublicationFrontmatter;
	const memberKeys = pub.authors.flatMap((author) => ('key' in author ? [author.key] : []));

	test('has a title, a valid date, and a known venue (or is a preprint)', () => {
		expect(pub.title).toBeTruthy();
		expect(new Date(pub.date).getTime()).not.toBeNaN();
		if (pub.venue || !pub.preprint) expect(Object.keys(venues)).toContain(pub.venue);
	});

	test('uses known authors, themes, and tags', () => {
		expect(unknown(memberKeys, Object.keys(people)), 'authors not in people.json').toEqual([]);
		expect(unknown(pub.themes, themeKeys), 'themes not in research_themes.json').toEqual([]);
		expect(unknown(pub.tags, tags), 'tags not in tags.json').toEqual([]);
	});

	test('has the files its pages use', () => {
		const files = memberKeys.map((key) => `imgs/people/${key}.jpg`);
		if (!pub.external_url) files.push(`pubs/${slug}.pdf`);
		if (pub.thumb !== false) files.push(`imgs/thumbs/${slug}.png`);
		// Only stubs show the teaser image; full HTML papers include their own figures
		if (pub.teaser && pub.stub !== false) files.push(`imgs/teasers/${slug}.png`);
		expect(missing(files), 'files missing from static/').toEqual([]);
	});
});
