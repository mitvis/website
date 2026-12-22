import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// /pubs/ only hosts individual papers; without this, the static server shows a directory listing.
// Send visitors to the research page, filtered to papers.
export const load: PageLoad = () => {
  // 307, not 308: browsers cache permanent redirects, which would keep stale targets.
  redirect(307, '/research/#type=paper');
};
