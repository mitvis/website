<script lang="ts">
  import { onMount } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { playWhenVisible } from '#lib/play-when-visible.js';

  let { name, href, title }: { name: string; href: string; title: string } = $props();

  // What the visitor chose with the button; until then, follow their reduced motion setting.
  let choice: boolean | undefined = $state();
  const playing = $derived(choice ?? !prefersReducedMotion.current);

  // The button does nothing without JavaScript, so leave it out of the prerendered page.
  let mounted = $state(false);
  onMount(() => {
    mounted = true;
  });
</script>

<div class="relative">
  <a {href} aria-label={title} class="block">
    <!-- Phones show the video at about 155px wide, so they get a 480px-wide encode -->
    <video muted loop playsinline preload="none" poster={`/videos/themes/${name}.webp`}
      {@attach playWhenVisible(playing, () => (choice = false))} class="w-full h-auto rounded-md border-1 border-zinc-200">
      <source src={`/videos/themes/${name}-480w.mp4`} type="video/mp4" media="(max-width: 767px)">
      <source src={`/videos/themes/${name}.mp4`} type="video/mp4">
    </video>
  </a>

  {#if mounted}
    <button type="button" onclick={() => (choice = !playing)} aria-label={`${playing ? 'Pause' : 'Play'} video: ${title}`}
      class="absolute right-1.5 bottom-1.5 flex size-6 cursor-pointer items-center justify-center rounded-full border-1 border-stone-300 bg-white/85 shadow-sm text-stone-500 hover:bg-white hover:text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700">
      <svg viewBox="0 0 16 16" class="size-3" fill="currentColor" aria-hidden="true">
        {#if playing}
          <path d="M3.5 2h3v12h-3zM9.5 2h3v12h-3z" />
        {:else}
          <path d="M4 2v12l10-6z" />
        {/if}
      </svg>
    </button>
  {/if}
</div>
