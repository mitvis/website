import _ from 'lodash';
import type { Component } from 'svelte';

import venues from '#lib/data/venues.json';
import people from '#lib/data/people.json';
import themes from '#lib/data/research_themes.json';

export const siteName = 'MIT Visualization Group';
export const missionStatement = 'We use visualization as a petri dish to study intelligence augmentation: how can computation help amplify our cognition and creativity, while respecting our agency?';

export const seo = {
  title: siteName,
  desc: missionStatement
};

export function isVideo(work: { type?: string }): work is VideoWork {
  return work.type === 'video';
}

export function isMemberAuthor(a: Author): a is MemberAuthor {
	return !!(a as MemberAuthor).key;
}

type Dated = { date: string | Date };
type PubModule = { default: Component; metadata: PublicationFrontmatter };

export const sortByDate = (a: Dated, b: Dated) => new Date(b.date).getTime() - new Date(a.date).getTime();

export function normalizeAwards(award: string | string[] | undefined): string[] | undefined {
  const awards = (Array.isArray(award) ? award : [award]).filter((a): a is string => !!a);
  return awards.length ? awards : undefined;
}

export function parsePub({default: content, metadata}: PubModule) {
  const fullTitle = metadata.title;
  const title = fullTitle.split(':');

  return {
    content,
    ...metadata,
    fullTitle,
    title: title[0].trim(),
    subtitle: title[1]?.trim(),
    year: new Date(metadata.date).getUTCFullYear(),
    venueKey: metadata.venue,
    venue: metadata.venue ? (venues as VenuesData)[metadata.venue] : undefined,
    award: normalizeAwards(metadata.award),
    authors: metadata.authors.map((author) => ({
      ...author,
      ...(isMemberAuthor(author) ? (people as PeopleData)[author.key] : {})
    }))
  };
}

export async function getPubs(): Promise<Publication[]> {
  const files = import.meta.glob('/src/routes/pubs/*.md');
	const pubs = await Promise.all(
		Object.entries(files).map(async ([path, resolver]) => {
      try {
        const pub = await resolver() as PubModule;
        const slug = path.slice(17, -3);
        const parsed = parsePub(pub);
        return {slug, ...parsed};
      } catch (error) {
        console.error(error);
        return null;
      }
		})
	);

  const validPubs = pubs.filter((pub): pub is NonNullable<typeof pub> => pub !== null);
  return validPubs.sort(sortByDate);
};

export async function getThemes(): Promise<Theme[]> {
  return themes;
}

// Keep the first theme in place and shuffle the rest. Call this in the browser
// (e.g., in onMount) so the order changes on every visit, not once per build.
export function shuffleThemes<T>(themes: T[]): T[] {
  return [themes[0], ..._.shuffle(themes.slice(1))];
}

export async function getThemesWithPubs() {
  const themes = await getThemes();
  const pubs = await getPubs();

  return themes.map(theme => ({
    ...theme,
    pubs: pubs
      .filter(pub => pub.themes?.includes(theme.key))
  }));
}