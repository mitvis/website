import _ from 'lodash';
import type { PageServerLoad } from './$types';
import { getPubs, getThemes, sortByDate } from '$lib';
import people from '$lib/data/people.json';
import tags from '$lib/data/tags.json';
import videosData from '$lib/data/videos.json';

// Runs at build time only. The result is serialized into the prerendered page,
// so the browser doesn't have to load every publication before the page settles.
export const load: PageServerLoad = async () => {
  const pubs = await getPubs();
  const themes = await getThemes();

  for (const pub of pubs) {
    pub.materials = pub.materials?.filter((material: Material) => !['cube', 'file-archive', 'registered'].includes(material.type));

    // Elevate a video
    if (typeof pub.videos?.figure === 'string') {
      pub.video = pub.videos.figure;
    } else if (typeof pub.videos?.talk === 'string') {
      pub.video = pub.videos.talk;
    }
  }

  const videos: VideoWork[] = videosData.map((video) => ({
    ...video,
    type: 'video',
    slug: video.youtube,
    year: new Date(video.date).getUTCFullYear(),
    authors: video.authors.map((author) => ({
      key: author.key,
      ...(people as PeopleData)[author.key]
    })),
  }));

  // A pub's rendered content is a component, which can't be serialized
  const work = [...pubs.map((pub) => _.omit(pub, 'content')), ...videos].sort(sortByDate);

  return { work, themes, tags };
};
