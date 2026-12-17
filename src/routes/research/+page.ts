import type { PageLoad } from './$types';
import { missionStatement, seo, siteName } from '$lib';

// Data comes from +page.server.ts; this only sets the page's SEO metadata,
// which also needs to happen on client-side navigation.
export const load: PageLoad = async ({ data }) => {
  seo.title = `Our Work | ${siteName}`;
  seo.desc = missionStatement;

  return {
    ...data,
    seo: {
      title: 'Our Work'
    }
  };
};
