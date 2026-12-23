<!--
  The MIT Vis logo, drawn as ten data marks. While the page is scrolled to the very top, the marks
  re-encode themselves on a loop: letters → bar chart → sorted bar chart → bubbles (each mark's
  centroid, sized by its area) → letters. Once the page scrolls, they return to the letters.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Spring } from 'svelte/motion';

  let { size = 75 }: { size?: number } = $props();

  type Box = { x: number; y: number; w: number; h: number; r: number };

  const ORANGE = '#B94700';
  const YELLOW = '#F0B323';
  const GREY = '#898D8D';
  const R = 1.86; // corner radius of the original artwork

  // The marks as drawn in the original artwork, in viewBox units.
  const MARKS = [
    { color: ORANGE, x: 306.799, y: 365.338, w: 17.674, h: 34.418 }, // M, left
    { color: ORANGE, x: 323.543, y: 398.826, w: 17.674, h: 17.674 }, // M, middle
    { color: ORANGE, x: 340.287, y: 365.338, w: 17.674, h: 34.418 }, // M, right
    { color: YELLOW, x: 369.589, y: 365.338, w: 17.674, h: 51.162 }, // i, stem
    { color: YELLOW, x: 370.055, y: 336.5, w: 17.674, h: 17.674 }, // i, dot
    { color: GREY, x: 398.892, y: 365.338, w: 51.162, h: 13.488 }, // S, top
    { color: GREY, x: 417.729, y: 384.174, w: 13.488, h: 13.488 }, // S, middle
    { color: GREY, x: 436.566, y: 396.733, w: 13.488, h: 11.395 }, // S, lower right
    { color: GREY, x: 398.892, y: 375.802, w: 13.488, h: 9.302 }, // S, upper left
    { color: GREY, x: 398.892, y: 403.012, w: 51.162, h: 13.488 } // S, bottom
  ];

  const LEFT = 306.799;
  const RIGHT = 450.054;
  const TOP = 336.5;
  const BASE = 416.5;

  // Each mark's "data value" is its area.
  const values = MARKS.map((m) => m.w * m.h);
  const maxValue = Math.max(...values);
  const indices = MARKS.map((_, i) => i);
  const centerX = (i: number) => MARKS[i].x + MARKS[i].w / 2;

  const letters: Box[] = MARKS.map(({ x, y, w, h }) => ({ x, y, w, h, r: R }));

  function bars(order: number[]): Box[] {
    const band = (RIGHT - LEFT) / MARKS.length;
    const w = band * 0.8;
    const boxes: Box[] = [];
    order.forEach((i, slot) => {
      const h = (values[i] / maxValue) * (BASE - TOP);
      boxes[i] = { x: LEFT + slot * band + (band - w) / 2, y: BASE - h, w, h, r: R };
    });
    return boxes;
  }

  const bubbles: Box[] = MARKS.map((m, i) => {
    const d = Math.sqrt(values[i]) * 0.45;
    return { x: m.x + m.w / 2 - d / 2, y: m.y + m.h / 2 - d / 2, w: d, h: d, r: d / 2 };
  });

  const LAYOUTS = [
    letters,
    bars([...indices].sort((a, b) => centerX(a) - centerX(b))),
    bars([...indices].sort((a, b) => values[b] - values[a])),
    bubbles
  ];

  const STEP = 2500; // how long (ms) the loop shows each layout

  const springs = letters.map((box) => new Spring(box, { stiffness: 0.12, damping: 0.42 }));
  let layout = $state(0);
  const isBars = $derived(layout === 1 || layout === 2);

  let reducedMotion = $state(false);
  let ready = $state(false);
  let scrolled = $state(false);

  let staggers: ReturnType<typeof setTimeout>[] = [];

  function goTo(next: number) {
    layout = next;
    staggers.forEach(clearTimeout);
    staggers = LAYOUTS[next].map((box, i) => setTimeout(() => springs[i].set(box), i * 30));
  }

  const playing = $derived(ready && !scrolled && !reducedMotion);

  $effect(() => {
    if (!playing) {
      goTo(0);
      return;
    }
    let step = 0;
    const timer = setInterval(() => {
      step = (step + 1) % LAYOUTS.length;
      goTo(step);
    }, STEP);
    return () => clearInterval(timer);
  });

  onMount(() => {
    reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const update = () => (scrolled = window.scrollY > 2);
    window.addEventListener('scroll', update, { passive: true });
    update();
    ready = true;

    return () => {
      window.removeEventListener('scroll', update);
      staggers.forEach(clearTimeout);
    };
  });
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="303 328 150 100"
  width="{size}px"
  height="{size * 1.33}px"
  class="w-full h-auto overflow-visible"
>
  <line
    x1={LEFT} x2={RIGHT} y1={BASE + 1.4} y2={BASE + 1.4}
    stroke={GREY} stroke-width="0.8" stroke-linecap="round"
    class="transition-opacity duration-500" opacity={isBars ? 1 : 0}
  />

  {#each springs as spring, i}
    {@const b = spring.current}
    <rect x={b.x} y={b.y} width={Math.max(0, b.w)} height={Math.max(0, b.h)} rx={b.r} fill={MARKS[i].color} />
  {/each}
</svg>
