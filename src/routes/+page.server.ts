import type { PageServerLoad } from './$types';
import fs from 'fs';
import { compile } from 'mdsvex';

import news from '#lib/data/news.json';
import people from '#lib/data/people.json';
import { getPubs, getThemesWithPubs } from '#lib';

// Runs at build time only. The result is serialized into the prerendered page,
// so the browser doesn't download the markdown compiler or every publication.
export const load: PageServerLoad = async () => {
  const themes = await getThemesWithPubs();
  const pubs = await getPubs();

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
      // Names the video's link, for screen readers
      video_title: pubs.find((pub) => theme.video_url === `/pubs/${pub.slug}`)?.fullTitle ?? theme.name
    }))),
    people,
    // Listed here, at build time, so a photo dropped into the folder shows up without code changes.
    // scripts/resize-imgs.js names photos by the date they were taken, so sorting by name puts
    // them newest first; any it couldn't date (not named YYYY-MM-DD…) go last.
    socialPhotos: fs.readdirSync('static/imgs/social')
      .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
      .sort((a, b) => {
        const datedA = /^\d{4}-\d{2}-\d{2}/.test(a), datedB = /^\d{4}-\d{2}-\d{2}/.test(b);
        return datedA !== datedB ? (datedA ? -1 : 1) : datedA ? b.localeCompare(a) : a.localeCompare(b);
      })
      .map((file) => `/imgs/social/${file}`)
  };
};
