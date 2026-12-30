<script>
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import Logo from './logos/mitvis.svelte';
  import { researchView } from '#lib/research-view.svelte.js';
  
  const path = $derived(page.url.pathname);
  const onWork = $derived(path.includes('/pubs') || path.includes('/research'));
  // Paper pages, and the research page filtered to papers, underline only "Papers".
  const papersOnly = $derived(path.includes('/pubs') || (path.includes('/research') && researchView.papersOnly));
  const current = 'font-bold underline underline-offset-4 decoration-amber-500';
  
  let isScrolled = $state(false);
  onMount(() => {
    const handleScroll = () => {
      isScrolled = window.scrollY > 20;
    };
    
    window.addEventListener('scroll', handleScroll);
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  });
</script>

<div id="header" class="sticky top-0 bg-white border-b-1 border-stone-300 mb-4 h-20 pb-2 {isScrolled ? 'md:h-11 md:pb-1' : 'md:h-16 md:pt-2'} z-10 flex items-center gap-2 transition-all duration-300">
  <a href="/" id="logo" aria-hidden="true" tabindex="-1" class="shrink-0 w-[clamp(54px,17.5vw,70px)] -mt-5 -mb-5 mr-2 hover:opacity-80 transition-all duration-300 {isScrolled ? 'md:w-[45px] md:-mt-3 md:-mb-2 md:mr-2' : 'md:w-[75px] md:mr-3'}">
    <Logo size={isScrolled ? 45 : 75} />
  </a>

  <!-- On mobile the nav sits in a row under the heading; on desktop, at the far right.
       The mobile logo and heading scale with the viewport to fill the row without wrapping. -->
  <div class="flex-1 flex flex-col md:flex-row md:justify-between md:items-center">
    <a href="/" id="wordmark">
      <h1 class="font-black text-zinc-800 hover:text-amber-700 transition-all duration-300 text-[length:clamp(1rem,calc(6.68vw_-_4.3px),1.5rem)] {isScrolled ? 'md:mt-1 md:text-xl' : 'md:mt-3 md:text-3xl'}">
        {#if path === '/'}
          <span class="hidden md:inline">Hi, we're the&nbsp;</span>MIT Visualization Group<span class="hidden md:inline">!</span>
        {:else}
          MIT Visualization Group
        {/if}
      </h1>
    </a>

    <nav class="text-zinc-700 transition-all duration-300 {isScrolled ? 'md:mt-1' : 'md:mt-5'}">
      <a href="/" class={path === '/' ? current : 'hover:text-zinc-500'}>Home</a>
      <span>&middot;</span>
      <a href="/research" class={onWork ? '' : 'hover:text-zinc-500'}>
        <span class={onWork ? current : ''}>Papers</span><span class={onWork && !papersOnly ? current : ''}>&nbsp;+ Talks</span>
      </a>
    </nav>
  </div>
</div>