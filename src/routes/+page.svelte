<script lang="ts">
  import _ from 'lodash';
  import { onMount } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import type { PageProps } from './$types';
  import { shuffleThemes } from '#lib';
  import SocialGallery from '#lib/components/SocialGallery.svelte';
  import { fadeEdges } from '#lib/fade-edges.js';
  import { playWhenVisible } from '#lib/play-when-visible.js';

  let { data }: PageProps = $props();

  const people = Object.entries(data.people).map(([kerberos, person]) => ({
    kerberos,
    ...person,
    firstname: person.name.split(' ')[0],
    lastname: person.name.split(' ')[1]
  }));

  const isResearchAlum = (person: (typeof people)[number]) =>
    person.title.includes('PhD') || person.title.includes('Postdoc') || person.title.includes('Scientist');
  const researchAlumni = people.filter((person) => person.alumni === true && isResearchAlum(person));
  const otherAlumni = people.filter((person) => person.alumni === true && !isResearchAlum(person));

  // The prerendered HTML uses a fixed order, so hydration matches it exactly.
  // Shuffle in the browser after mount, then fade in, so each visit gets a fresh
  // order without the content visibly re-sorting.
  let themes = $state(data.themes);
  let members = $state(people.filter((person) => person.alumni !== true));
  let alumni = $state([...researchAlumni, ...otherAlumni]);
  let shuffled = $state(false);

  onMount(() => {
    themes = shuffleThemes(themes);
    members = _.shuffle(members);
    alumni = [..._.shuffle(researchAlumni), ..._.shuffle(otherAlumni)];
    shuffled = true;
  });

  // The block pins 12px under the scrolled header (2.75rem tall), so top-14 = 3.5rem.
  // On screens too short for the whole sidebar even with Alumni at its minimum, raise the sticky
  // offset so the block sticks with its bottom (the photo gallery) at the bottom of the screen.
  let sidebar: HTMLElement | undefined = $state();
  let sidebarTop: string | undefined = $state();

  onMount(() => {
    if (!sidebar) return;
    const el = sidebar;
    // scrollHeight, not offsetHeight: the block's max height caps the latter.
    const update = () => (sidebarTop = `min(3.5rem, ${window.innerHeight - el.scrollHeight - 12}px)`);
    const observer = new ResizeObserver(update);
    for (const child of el.children) observer.observe(child);
    window.addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  });

  const fade = $derived(`transition-opacity duration-300 ${shuffled ? 'opacity-100' : 'opacity-0'}`);
</script>

<svelte:head>
  <!-- Without JavaScript nothing gets shuffled, so show the fixed order -->
  <noscript><style>.shuffle-fade { opacity: 1 !important; }</style></noscript>
</svelte:head>

<p class="text-xl mb-2 text-stone-700">
  We use visualization as a petri dish to study <strong>intelligence augmentation</strong>: how can computation help amplify our cognition and creativity, while respecting our agency?
</p>

<div class="md:flex">
  <div class="w-full md:w-4/5 md:mr-7">
    <h2 class="text-xl font-black uppercase text-amber-700 mb-2 mt-4">Research Themes</h2>

    <div class="shuffle-fade {fade}">
    {#each themes as theme (theme.key)}
      <div class="flex gap-4 bg-amber-500/10 border-1 border-amber-200 rounded-lg mb-7 p-4">

        <div class="w-1/2">
          <a href={`/research/#theme=${theme.key}`} class="hover:underline hover:decoration-amber-700">
            <h2 class="text-lg font-black text-amber-700">{theme.name}</h2>
          </a>
          <p class="prose prose-sm prose-stone-700 prose-a:font-normal prose-a:italic prose-a:no-underline prose-a:hover:underline mb-2">{@html theme.desc}</p>

          <a href={theme.video_url} aria-label={theme.video_title}>
            <!-- Phones show the video at about 155px wide, so they get a 480px-wide encode -->
            <video muted loop playsinline preload="none" poster={`/videos/themes/${theme.key}.webp`}
              {@attach playWhenVisible(!prefersReducedMotion.current)} class="w-full h-auto rounded-md border-1 border-zinc-200">
              <source src={`/videos/themes/${theme.key}-480w.mp4`} type="video/mp4" media="(max-width: 767px)">
              <source src={`/videos/themes/${theme.key}.mp4`} type="video/mp4">
            </video>
          </a>
        </div>

        <div class="w-1/2 my-1">
          <h3 class="text-sm font-black text-muted mb-2">Latest & Greatest</h3>

          <div class="h-9/10 relative">
            <div class="absolute inset-0 h-full overflow-y-auto fade-y" {@attach fadeEdges()}>
              {#each theme.pubs as pub}
                <a href={`/pubs/${pub.slug}`} class="flex flex-col gap-1 group bg-white rounded-md border-1 border-transparent shadow-sm hover:border-amber-300 p-2 mb-2">
                  <p class="text-sm text-amber-700 group-hover:text-amber-800 font-semibold">
                    {pub.fullTitle}
                  </p>

                  <p class="text-xs text-stone-600">
                    {#each pub.authors as author, i}
                        {author.name}{#if i < pub.authors.length - 1},&nbsp;{/if}
                    {/each}
                  </p>

                  <p class="text-xs text-muted">
                    {pub.venue?.short} {pub.year}
                    {#if pub.award}
                    &middot;  <span class="text-violet-800 font-semibold">{pub.award.join(' · ')}</span>
                    {/if}
                  </p>
                </a>
              {/each}
            </div>

          </div>
        </div>
      </div>
    {/each}
    </div>
  </div>

  <div class="w-full md:w-1/5">
    <h2 class="text-xl font-black uppercase text-violet-700 mb-2 mt-4">News</h2>

    <div class="h-[300px] relative">
      <div class="absolute inset-0 h-[300px] overflow-y-auto fade-y" {@attach fadeEdges()}>
        {#each data.news as item}
          <div class="item bg-violet-50 border-1 border-violet-100 rounded-lg p-2 mb-4">
            <p class="text-xs text-muted italic mb-1">{item.date}</p>
            <p class="prose prose-sm prose-zinc-600 prose-a:text-violet-800 prose-a:no-underline prose-a:font-bold prose-a:hover:text-violet-600">{@html item.desc}</p>
          </div>
        {/each}
      </div>
    </div>

    <!-- Capped at the viewport's height so the gallery at the bottom stays visible; the Alumni
         list absorbs the difference, shrinking from 300px to as little as 120px. -->
    <div bind:this={sidebar} style:top={sidebarTop} class="@container sticky top-14 mt-4 md:flex md:flex-col md:max-h-[calc(100vh-4.25rem)]">
      <h2 class="text-xl font-black uppercase text-lime-700 mb-2">People</h2>

    <div class="shuffle-fade {fade} grid grid-cols-5 md:grid-cols-3 gap-0.5 w-full">
      {#each members as person (person.kerberos)}
        <a href={person.url} class="group relative">
          <img src={`/imgs/people/${person.kerberos}.jpg`} alt={person.name} class="rounded-xl opacity-80 group-hover:opacity-100 group-hover:shadow-sm" />
          <p class="absolute left-1 bottom-0.5 xl:bottom-1 text-xs xl:text-base leading-none xl:leading-[0.9] font-black text-white group-hover:text-lime-300 text-shadow-lg/50 group-hover:text-shadow-lg/100">
            {person.firstname}
            <span class="hidden group-hover:inline text-[0.6rem] font-normal"><br>{person.title}</span>
          </p>
        </a>
      {/each}
    </div>

    <h3 class="text-sm font-bold text-lime-700 mb-2 mt-4">Alumni</h3>

    <div class="h-[300px] md:h-auto md:flex-[1_1_300px] md:min-h-[120px] md:max-h-[300px] relative">
      <div {@attach fadeEdges()} class="shuffle-fade {fade} fade-y absolute inset-0 overflow-y-auto grid grid-cols-2 md:grid-cols-1 gap-0.5">
        {#each alumni as person (person.kerberos)}
          <a href={person.url} class="flex items-center mb-2 group bg-lime-50 border-1 border-lime-200 hover:border-lime-300 rounded-xl hover:shadow-sm px-2 py-1">
            <img src={`/imgs/people/${person.kerberos}.jpg`} alt={person.name} loading="lazy"
              class="w-1/6 rounded-xl object-scale-down mr-2 opacity-80 group-hover:opacity-100" />

            <div>
              <p class="font-medium text-sm text-lime-700 group-hover:underline">{person.name}</p>
              <p class="text-xs text-csail-dark-grey">{person.title} {#if person.next} <br> &rdca; {person.next}{/if}</p>
            </div>
          </a>
        {/each}
        </div>
      </div>

      <!-- Sized to the sidebar's width (cqi) so it stays on one line: 14px when there's room,
           shrinking to no less than 12px. It needs about 13.5× its font size in width. -->
      <p class="text-[length:clamp(0.75rem,7.2cqi,0.875rem)] text-balance font-serif font-bold text-lime-700 mb-2 mt-4">Hello from Cambridge, MA!</p>

      <div class="shrink-0">
        <SocialGallery photos={data.socialPhotos} />
      </div>
    </div>
  </div>
</div>