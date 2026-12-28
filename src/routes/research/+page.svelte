<script lang="ts">
  import { onMount } from 'svelte';
  import _ from 'lodash';
  import FlexSearch from 'flexsearch';
  import {Masonry} from 'svelte-bricks';
  import Youtube from 'svelte-youtube-embed';
  
  import type { PageProps } from './$types';
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { isVideo, shuffleThemes } from '#lib';
  import { researchView } from '#lib/research-view.svelte.js';

  let { data }: PageProps = $props();

  const index = new FlexSearch.Document({
    index: ['text'],
    tokenize: 'forward'
  });

  let query = $state('');
  let filters = $state({
    themes: [] as string[], 
    tags: [] as string[],
    // 'paper' or 'talk'
    types: [] as string[]
  });

  $effect(() => {
    researchView.papersOnly = _.isEqual(filters.types, ['paper']);
    return () => (researchView.papersOnly = false);
  });

  let pubs = $derived.by(() => {
    let pubs = data.work;
    if (query) {
      const results = index.search(query);
      const resultSlugs = new Set(results.map(r => r.result).flat());
      pubs = pubs.filter(pub => resultSlugs.has(pub.slug));
    }

    if (filters.themes.length) pubs = pubs.filter(pub => filters.themes.every(theme => pub.themes?.includes(theme)));
    if (filters.tags.length) pubs = pubs.filter(pub => filters.tags.every(tag => pub.tags?.includes(tag)));
    if (filters.types.length) pubs = pubs.filter(pub => filters.types.includes(isVideo(pub) ? 'talk' : 'paper'));

    return pubs;
  });

  // If searching/filtering, collapse results into single masonry grid
  let pubsByYear = $derived(_.groupBy(pubs, pub => query || filters.themes.length || filters.tags.length ? '' : pub.year));
  let years = $derived(_.keys(pubsByYear).sort((a, b) => +b - +a));

  let counts = $derived.by(() => {
    const counts: Record<string, number> = {};

    for (const theme of data.themes) counts[theme.key] = 0;
    for (const tag of data.tags) counts[tag] = 0;
    
    for (const pub of pubs) {
      for (const theme of pub.themes || []) counts[theme]++;
      for (const tag of pub.tags || []) counts[tag]++;
    }

    return counts;
  });

  let timer: NodeJS.Timeout;
  function debounceQuery(q: string) {
    clearTimeout(timer);
    timer = setTimeout(() => (query = q), 150);
  }

  function toggleFilter(type: 'themes' | 'tags', key: string) {
    if (filters[type].includes(key)) {
      filters[type] = filters[type].filter(k => k !== key);
    } else {
      filters[type].push(key);
    }
    syncHistory();
  }

  function clearFilters() {
    query = '';
    filters.themes = [];
    filters.tags = [];
    filters.types = [];
    syncHistory();
  }

  // Shuffled on mount (not at build time) so the order changes on every visit
  let themes = $state(data.themes);
  let shuffled = $state(false);

  function parseHash() {
    filters.themes = [];
    filters.tags = [];
    filters.types = [];
    const hash = location.hash.slice(1);
    if (!hash) return;

    for (const [key, value] of new URLSearchParams(hash)) {
      filters[`${key}s` as keyof typeof filters]?.push(value);
    }
  }

  function syncHistory() {
    const parts = [
      ...filters.themes.map((t) => `theme=${t}`),
      ...filters.tags.map((t) => `tag=${t}`),
      ...filters.types.map((t) => `type=${t}`),
    ];
    const hash = parts.length ? `#${parts.join('&')}` : '';
    const url = page.url.pathname + page.url.search + hash;
    goto(url, {
      shallow: true,
      state: {
        researchFilters: { themes: [...filters.themes], tags: [...filters.tags], types: [...filters.types] },
      },
    });
  }

  // Restore filters on back/forward (syncHistory is not called here)
  $effect(() => {
    const rf = page.state.researchFilters;
    if (!rf) return;
    if (_.isEqual(rf.themes, filters.themes) && _.isEqual(rf.tags, filters.tags) && _.isEqual(rf.types, filters.types)) return;
    filters.themes = rf.themes;
    filters.tags = rf.tags;
    filters.types = rf.types ?? [];
  });

  onMount(() => {
    themes = shuffleThemes(themes);
    shuffled = true;

    for (const pub of data.work) {
      index.add({
        id: pub.slug,
        // One field, so a search can mix, e.g., an author and a topic
        text: [
          pub.fullTitle ?? pub.title,
          pub.abstract,
          ...pub.authors.map((author) => author.name),
          isVideo(pub) ? pub.venue : pub.venue?.full ?? pub.venueKey,
        ].join(' '),
      });
    }

    // Initial landing has no researchFilters in history; restore from hash on back
    const onPopState = () => {
      if (!page.state.researchFilters) parseHash();
    };
    addEventListener('popstate', onPopState);
    return () => removeEventListener('popstate', onPopState);
  });

  // Read filters on arrival, including navigations while already on this page
  // (e.g., clicking "Papers + Talks" in the header from /research/#type=paper).
  afterNavigate(({ shallow }) => {
    // Filter changes made on this page are shallow navigations, and already applied
    if (shallow) return;
    const rf = page.state.researchFilters;
    if (rf) {
      filters.themes = rf.themes;
      filters.tags = rf.tags;
      filters.types = rf.types ?? [];
    } else {
      parseHash();
    }
  });
</script>

<svelte:head>
  <!-- Without JavaScript nothing gets shuffled, so show the fixed order -->
  <noscript><style>.shuffle-fade { opacity: 1 !important; }</style></noscript>
</svelte:head>

<div class="block md:flex gap-2 border-b border-stone-200 pb-3 -mb-3">
  <div class="w-full md:w-1/3 pr-5">
    <h3 class="text-2xl font-black text-stone-700">Our Work</h3>

    <input type="search"
          oninput={(e) => debounceQuery(e.currentTarget.value)} 
          placeholder="Search title, abstract, or authors..."       
          class="my-2 block text-xs font-sans w-full rounded-md border-gray-300 shadow-xs focus:border-amber-300 focus:ring focus:ring-amber-200 focus:ring-opacity-50" />

    {#if query || filters.themes.length || filters.tags.length || filters.types.length}
      <p class="text-xs text-stone-700 italic">
        Showing {pubs.length} of {data.work.length} items
        <button onclick={clearFilters} class="text-xs text-muted cursor-pointer">(Clear)</button>
      </p>
    {/if}
  </div>

  <div class="w-full mt-5 md:mt-0 md:w-2/3 flex flex-row justify-between">
    <div class="w-1/2">
      <h4 class="text-sm font-bold text-stone-700 mb-1">Themes</h4>

      <div class="transition-opacity duration-300 {shuffled ? 'opacity-100' : 'opacity-0'} shuffle-fade">
      {#each themes as theme (theme.key)}
        <button onclick={() => toggleFilter('themes', theme.key)} aria-pressed={filters.themes.includes(theme.key)} 
          class="block w-auto text-xs text-stone-700 text-left cursor-pointer rounded-xl border-1 {filters.themes.includes(theme.key) ? 'bg-lime-100 border-lime-600/50' : 'bg-white border-stone-200'} hover:bg-stone-200/75 hover:border-stone-300 px-2 py-1 mr-2 mb-1 transition-all duration-200">
          {theme.name} 
          <span class="text-muted">({counts[theme.key]})</span>
        </button>
      {/each}
      </div>
    </div>

    <div class="w-1/2">
      <h4 class="text-sm font-bold text-stone-700 mb-1">Tags</h4>

      {#each data.tags as tag (tag)}
        <button onclick={() => toggleFilter('tags', tag)} aria-pressed={filters.tags.includes(tag)} 
          class="inline-block text-xs text-stone-700 text-left capitalize cursor-pointer rounded-xl border-1 {filters.tags.includes(tag) ? 'bg-lime-100 border-lime-600/50' : 'bg-white border-stone-200'} hover:bg-stone-200/75 hover:border-stone-300 px-2 py-1 mr-2 mb-1 transition-all duration-200">
          {tag}
          <span class="text-muted">({counts[tag]})</span>
        </button>
      {/each}
    </div>
  </div>
</div>

{#each years as year (year)}
  <h3 class="text-xl font-black text-stone-700 mb-4 mt-10">{year}</h3>

  <!-- Masonry measures its width in the browser; until then, assume a typical
       desktop width (4 columns) so the prerendered layout doesn't start as 1 column.
       A year's grid can update once more while it's being removed, after its key has
       left pubsByYear, so fall back to no items; Masonry throws on undefined. -->
  <Masonry 
    masonryWidth={1200}
    minColWidth={250}
    maxColWidth={300}
    gap={30}
    items={pubsByYear[year] ?? []} idKey="slug">

    {#snippet children({ item: pub })}
      <div class="p-3 rounded-lg overflow-hidden shadow-sm hover:shadow-md hover:cursor-pointer transition-all duration-200 border-1 {pub.award ? 'bg-violet-50 border-violet-200 hover:bg-violet-100 hover:border-violet-300' : pub.feature ? 'bg-amber-500/10 border-amber-200 hover:bg-amber-400/18 hover:border-amber-300' : 'bg-white border-stone-200/50 hover:bg-stone-100/75 hover:border-stone-300'}">
        {#if pub.thumb !== false || pub.video}
          <div class="-mx-3 -mt-3 mb-2 z-10">
            {#if isVideo(pub)}
              <Youtube id={pub.youtube} thumbnail={undefined} animations={false} --title-color="transparent" --title-shadow-color="transparent" --play-button="none">
                {#snippet play_button()}
                  <div class="w-full h-full flex items-center justify-center">
                    <i class="fas fa-play text-white text-4xl text-shadow-lg"></i>
                  </div>
                {/snippet}
              </Youtube>
            {:else if pub.video && typeof pub.video === 'string'}
              <Youtube id={pub.video} animations={false} --title-color="transparent" --title-shadow-color="transparent" --play-button="none">
                {#snippet play_button()}
                  <div class="w-full h-full flex items-center justify-center">
                    <i class="fas fa-play text-white text-4xl text-shadow-lg"></i>
                  </div>
                {/snippet}

                {#snippet thumbnail()}
                  <img
                    slot="thumbnail"                    
                    src={`/imgs/thumbs/${pub.slug}.png`}
                    alt={pub.fullTitle}
                    loading="lazy"
                    class="w-full h-auto"
                  />
                {/snippet}
              </Youtube>
            {:else}
              <!-- Repeats the title's link, so only the mouse needs it -->
              <a href={`/pubs/${pub.slug}`} tabindex="-1" aria-hidden="true">
                <img src={`/imgs/thumbs/${pub.slug}.png`} 
                alt={pub.fullTitle} loading="lazy" class="w-full h-auto" />
              </a>
            {/if}
          </div>
        {/if}
        <!-- The title's link stretches over the text (after:inset-0), so all of it is clickable but
             keyboards and screen readers get one link. Other links sit above it with z-1. -->
        <div class="group relative">
          <a href={isVideo(pub) ? `https://youtu.be/${pub.youtube}` : `/pubs/${pub.slug}`} class="block after:absolute after:inset-0">
            <h4 class="text-md font-bold {pub.award ? 'text-violet-800' : 'text-amber-700'}">
              {#if pub.award}
                <i class="fas fa-award mr-1"></i>
              {:else if pub.feature}
                <span class="text-xs">&#9733;</span>
              {/if}
              <span class="group-hover:underline">{pub.title}</span>
            </h4>
          </a>
          {#if pub.subtitle}
            <p class="text-sm {pub.award ? 'text-violet-600' : 'text-amber-700'} font-semibold">
              {pub.subtitle}
            </p>
          {/if}

          <p class="text-sm text-stone-600 my-2">
            {#each pub.authors as author, i (i)}
                {author.name}{#if author.equal}*{/if}{#if i < pub.authors.length - 1},&nbsp;{/if}
            {/each}
          </p>


          <p class="text-xs text-muted mb-2">
            {#if isVideo(pub)}
              {pub.venue}, {new Date(pub.date).toLocaleString('en-US', { month: 'short' })} {pub.year}
            {:else}
              {pub.venue?.short} {pub.year}
            {/if}
          </p>

          {#if !isVideo(pub)}
            <p class="relative z-1 w-fit">
              <a href={pub.external_url ?? `/pubs/${pub.slug}.pdf`} data-sveltekit-reload class="text-md text-muted {pub.award ? 'hover:text-violet-800' : 'hover:text-amber-700'} mr-2" aria-label={pub.external_url ? 'Paper' : 'PDF Paper'}>
                <i class="far {pub.external_url ? 'fa-file-lines' : 'fa-file-pdf'}"></i> 
              </a>

              {#each pub.materials || [] as material, i (i)}
                <a href={material.url} class="text-md text-muted {pub.award ? 'hover:text-violet-800' : 'hover:text-amber-700'} mr-2" aria-label={material.name}>
                  <i class="fas fa-{material.type}"></i> 
                </a>
              {/each}
            </p>
          {/if}
        </div>
      </div>
    {/snippet}
  </Masonry>
{/each}