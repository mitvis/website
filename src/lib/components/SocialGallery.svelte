<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

  let { photos }: { photos: string[] } = $props();

  const CYCLE_MS = 5500;
  // After a click, hold the chosen photo a little longer before cycling resumes.
  const CLICK_HOLD_MS = 12000;
  const FADE_MS = 600;

  let current = $state(0);

  let hovered = $state(false);
  let onScreen = $state(true);
  let pageVisible = $state(true);
  let reducedMotion = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let gallery: HTMLElement | undefined = $state();
  let strip: HTMLElement | undefined = $state();

  const running = $derived(!hovered && onScreen && pageVisible && !reducedMotion && photos.length > 1);
  const fadeMs = $derived(reducedMotion ? 0 : FADE_MS);

  function show(i: number) {
    current = i;
    // Keep the active thumbnail in view, centered where possible. Scrolls only the strip,
    // never the page (unlike scrollIntoView).
    const thumb = strip?.children[i] as HTMLElement | undefined;
    if (strip && thumb) {
      strip.scrollTo({
        left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
        behavior: reducedMotion ? 'instant' : 'smooth'
      });
    }
  }

  function schedule(delay = CYCLE_MS) {
    clearTimeout(timer);
    if (!running) return;
    timer = setTimeout(() => {
      show((current + 1) % photos.length);
      schedule();
    }, delay);
  }

  function choose(i: number) {
    show(i);
    schedule(CLICK_HOLD_MS);
  }

  $effect(() => {
    if (running) schedule();
    else clearTimeout(timer);
    return () => clearTimeout(timer);
  });

  onMount(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = motion.matches;
    const onMotion = () => (reducedMotion = motion.matches);
    motion.addEventListener('change', onMotion);

    const onVisibility = () => (pageVisible = !document.hidden);
    document.addEventListener('visibilitychange', onVisibility);

    const observer = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
    if (gallery) observer.observe(gallery);

    // Warm the cache so each photo is ready to fade in when its turn comes.
    for (const src of photos.slice(1)) new Image().src = src;

    return () => {
      motion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
    };
  });
</script>

{#if photos.length}
  <div
    bind:this={gallery}
    role="group"
    aria-label="Photos from lab socials"
    onpointerenter={(e) => (hovered = e.pointerType === 'mouse')}
    onpointerleave={() => (hovered = false)}
  >
    <div class="relative aspect-[4/3] overflow-hidden rounded-xl bg-lime-50">
      {#key photos[current]}
        <img src={photos[current]} alt="Members of the MIT Visualization Group at a lab social"
          transition:fade={{ duration: fadeMs }}
          class="absolute inset-0 h-full w-full object-cover" />
      {/key}
    </div>

    {#if photos.length > 1}
      <div class="relative mt-0.5">
        <div bind:this={strip} class="flex gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {#each photos as src, i (src)}
            <button type="button" onclick={() => choose(i)} aria-label={`Show photo ${i + 1} of ${photos.length}`}
              aria-current={i === current}
              class="group relative aspect-[4/3] w-[calc((100%-0.375rem)/4.4)] shrink-0 cursor-pointer overflow-hidden rounded-md bg-lime-50">
              <img {src} alt="" loading="lazy"
                class="h-full w-full object-cover transition-opacity duration-300 {i === current ? 'opacity-100' : 'opacity-50 group-hover:opacity-90'}" />
              {#if i === current}
                <span class="absolute inset-0 rounded-md ring-2 ring-inset ring-lime-500"></span>
              {/if}
            </button>
          {/each}
        </div>
        <!-- Fade the strip's right edge to hint that it scrolls -->
        <div class="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-r from-transparent to-white"></div>
      </div>
    {/if}
  </div>
{/if}
