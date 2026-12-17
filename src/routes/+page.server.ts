import type { PageServerLoad } from './$types';
import { compile } from 'mdsvex';

import news from '$lib/data/news.json';
import people from '$lib/data/people.json';
import { getThemesWithPubs } from '$lib';

// Runs at build time only. The result is serialized into the prerendered page,
// so the browser doesn't download the markdown compiler or every publication.
export const load: PageServerLoad = async () => {
  const themes = await getThemesWithPubs();

  return {
    news: await Promise.all(news.slice(0, 10).map(async (item) => ({
      date: item.date,
      desc: (await compile(item.desc))?.code || item.desc
    }))),
    themes: await Promise.all(themes.map(async (theme) => ({
      ...theme,
      // Keep only the fields the listing shows; a pub's rendered content can't be serialized
      pubs: theme.pubs.slice(0, 5).map(({ slug, fullTitle, authors, venue, year, award }) => ({
        slug, fullTitle, authors, venue, year, award
      })),
      desc: (await compile(theme.desc))?.code || theme.desc,
    }))),
    people
  };
};
