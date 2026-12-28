<script lang="ts">
  import PubVideo from '#lib/components/PubVideo.svelte';
  import Bibtex from '#lib/components/Bibtex.svelte';

  let { data, displayYear, slug } = $props();
</script>

<div class="md:flex gap-10">
  <div class={`w-full ${data.teaser || data.videos ? 'md:w-1/2' : 'md:w-3/5'}`}>
    <h2 class="text-lg font-bold text-stone-700">Abstract</h2>
  
    <div class="prose prose-stone-700 mb-4" contenteditable="false">
      <data.content />
    </div>

    {#if data.teaser || data.videos}
      <Bibtex pub={data} slug={slug} displayYear={displayYear} />
    {/if}
  </div>
  <div class={`w-full mt-2 ${data.teaser || data.videos ? 'md:w-1/2' : 'md:w-2/5'} md:mt-0`}>
    {#if data.teaser}
      <div class="w-full p-2 border-1 border-stone-100 shadow-md rounded-md">
        <a href={`/imgs/teasers/${slug}.png`}><img src={`/imgs/teasers/${slug}.png`} alt={data.fullTitle} /></a>
        <p class="text-sm text-muted mt-2">
          {data.teaser}
        </p>
      </div>
    {/if}

    {#if data.videos}
      {#if data.videos.figure}
        <h2 class="text-md font-bold text-stone-700 mt-4">Demo</h2>
        <PubVideo video={data.videos.figure} title={`Demo: ${data.fullTitle}`} />
      {/if}
      {#if data.videos.talk}
        <h2 class="text-md font-bold text-stone-700 mt-4">Talk</h2>
        <PubVideo video={data.videos.talk} title={`Talk: ${data.fullTitle}`} />
      {/if}
    {/if}

    {#if !data.teaser && !data.videos}
      <Bibtex pub={data} slug={slug} displayYear={displayYear} />
    {/if}
  </div>
</div>