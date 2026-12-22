<script lang="ts">
  import { slide } from 'svelte/transition';

  // `parent` is the index of the nearest preceding entry with a smaller depth, or -1.
  type Entry = { id: string; text: string; depth: number; parent: number };

  let { container }: { container: HTMLElement | undefined } = $props();
  let entries: Entry[] = $state([]);
  let active = $state(-1);
  let box: HTMLElement | undefined = $state();

  const SCROLL_MS = 350;
  // Entries deeper than this (0 = section, 1 = subsection) stay collapsed unless their parent is active.
  const ALWAYS_SHOWN_DEPTH = 1;

  let headings: HTMLElement[] = [];
  // While a TOC click is in flight, pin the clicked entry as active: the page may not be able to
  // scroll far enough to bring a short final section to the top. Cleared by the next user scroll.
  let pinned = false;

  function slugify(text: string) {
    return text.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
  }

  function headingText(h: HTMLElement) {
    const clone = h.cloneNode(true) as HTMLElement;
    // Drop duplicate MathML text from KaTeX and footnote markers.
    clone.querySelectorAll('.katex-mathml, .footnote-ref, sup a[href^="#fn"]').forEach((el) => el.remove());
    // LaTeXML section numbers (e.g., <span class="ltx_tag">1</span>Introduction) lose their trailing space.
    clone.querySelectorAll('.ltx_tag').forEach((el) => el.append(' '));
    return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  function headerHeight() {
    return document.getElementById('header')?.offsetHeight ?? 0;
  }

  // The active entry is the last heading scrolled to (just below the sticky header).
  function updateActive() {
    if (pinned || !headings.length) return;
    const threshold = headerHeight() + 32;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atBottom) {
      active = headings.length - 1;
      return;
    }
    let idx = -1;
    for (let i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top <= threshold) idx = i;
      else break;
    }
    active = idx;
  }

  // An effect, not onMount: the parent's bind:this sets `container` after this child mounts.
  $effect(() => {
    if (!container) return;
    const found = Array.from(container.querySelectorAll<HTMLElement>('h2, h3, h4'))
      // Skip headings inside a paper's own in-body table of contents.
      .filter((h) => !h.closest('nav'))
      .map((h) => ({ h, text: headingText(h) }))
      .filter(({ text }) => text);

    const used = new Set<string>();
    for (const { h, text } of found) {
      if (!h.id) {
        let id = slugify(text) || 'section';
        for (let i = 1; used.has(id) || document.getElementById(id); i++) id = `${slugify(text) || 'section'}-${i}`;
        h.id = id;
      }
      used.add(h.id);
    }

    headings = found.map(({ h }) => h);
    const minDepth = Math.min(...headings.map((h) => Number(h.tagName[1])));
    const list: Entry[] = [];
    found.forEach(({ h, text }) => {
      const depth = Number(h.tagName[1]) - minDepth;
      let parent = list.length - 1;
      while (parent >= 0 && list[parent].depth >= depth) parent = list[parent].parent;
      list.push({ id: h.id, text, depth, parent });
    });
    entries = list;

    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateActive);
    };
    const unpin = () => (pinned = false);
    updateActive();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('wheel', unpin, { passive: true });
    window.addEventListener('touchmove', unpin, { passive: true });
    window.addEventListener('keydown', unpin);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', unpin);
      window.removeEventListener('touchmove', unpin);
      window.removeEventListener('keydown', unpin);
    };
  });

  // The active entry and its ancestors.
  const activePath = $derived.by(() => {
    const path = new Set<number>();
    for (let i = active; i >= 0; i = entries[i].parent) path.add(i);
    return path;
  });

  const visible = $derived(
    entries
      .map((entry, i) => ({ entry, i }))
      .filter(({ entry }) => entry.depth <= ALWAYS_SHOWN_DEPTH || activePath.has(entry.parent))
  );

  // Keep the active entry visible when the TOC is taller than its pinned box. Scrolls only the box, not the page.
  $effect(() => {
    if (!box || active < 0) return;
    const link = box.querySelector<HTMLElement>(`[data-toc-index="${active}"]`);
    if (!link) return;
    const top = link.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + link.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: top - box.clientHeight / 3, behavior: 'smooth' });
    }
  });

  function scrollTo(event: MouseEvent, index: number) {
    const target = headings[index];
    if (!target) return;
    event.preventDefault();
    history.replaceState(history.state, '', `#${encodeURIComponent(target.id)}`);
    active = index;
    pinned = true;

    const startY = window.scrollY;
    // Land below the sticky site header.
    const endY = target.getBoundingClientRect().top + startY - headerHeight() - 16;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo(0, endY);
      return;
    }

    const start = performance.now();
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    function step(now: number) {
      const t = Math.min(1, (now - start) / SCROLL_MS);
      window.scrollTo(0, startY + (endY - startY) * ease(t));
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
</script>

{#if entries.length > 1}
  <nav aria-label="Table of contents" class="md:sticky md:top-18 mt-4">
    <h3 class="text-md font-bold text-stone-700">Contents</h3>
    <div bind:this={box} class="relative text-sm bg-stone-100 rounded-md p-2 mb-4 md:max-h-[calc(100vh-7rem)] overflow-y-auto">
      <ul>
        {#each visible as { entry, i } (entry.id)}
          <li
            transition:slide={{ duration: 150 }}
            style:padding-left={`${entry.depth * 0.85}rem`}
            class={entry.depth === 0 ? 'mt-1.5 first:mt-0' : ''}
          >
            <a
              href={`#${entry.id}`}
              data-toc-index={i}
              aria-current={i === active ? 'location' : undefined}
              onclick={(e) => scrollTo(e, i)}
              class={[
                'block py-0.5 leading-snug hover:text-amber-700',
                entry.depth === 0 && 'font-semibold',
                i === active ? 'text-amber-700' : entry.depth === 0 ? 'text-stone-700' : 'text-stone-600'
              ]}
            >{entry.text}</a>
          </li>
        {/each}
      </ul>
    </div>
  </nav>
{/if}
