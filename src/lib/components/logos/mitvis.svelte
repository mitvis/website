<!--
  The MIT Vis logo, drawn as ten data marks. While the page is scrolled to the very top, the marks
  re-encode themselves on a loop: letters → bar chart → sorted bar chart → the Stata Center, as
  the CSAIL logo draws it → bubbles (each mark's centroid, sized by its area) → letters. Once the
  page scrolls, they return to the letters.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Spring } from 'svelte/motion';

  let { size = 75 }: { size?: number } = $props();

  // Each mark is a quadrilateral, so layouts can tilt and taper marks as well as move and resize
  // them. p: its corners [x, y] clockwise from top left; r: corner radius.
  type Point = [number, number];
  type Quad = { p: [Point, Point, Point, Point]; r: number };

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

  const rect = (x: number, y: number, w: number, h: number, r: number): Quad => ({
    p: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]],
    r
  });

  // Each mark's "data value" is its area.
  const values = MARKS.map((m) => m.w * m.h);
  const maxValue = Math.max(...values);
  const indices = MARKS.map((_, i) => i);
  const centerX = (i: number) => MARKS[i].x + MARKS[i].w / 2;

  const letters: Quad[] = MARKS.map(({ x, y, w, h }) => rect(x, y, w, h, R));

  function bars(order: number[]): Quad[] {
    const band = (RIGHT - LEFT) / MARKS.length;
    const w = band * 0.8;
    const quads: Quad[] = [];
    order.forEach((i, slot) => {
      const h = (values[i] / maxValue) * (BASE - TOP);
      quads[i] = rect(LEFT + slot * band + (band - w) / 2, BASE - h, w, h, R);
    });
    return quads;
  }

  const bubbles: Quad[] = MARKS.map((m, i) => {
    const d = Math.sqrt(values[i]) * 0.45;
    return rect(m.x + m.w / 2 - d / 2, m.y + m.h / 2 - d / 2, d, d, d / 2);
  });

  // The Stata Center's three volumes, traced from the CSAIL logo (in its pixels, where the
  // volumes span x 22–1098 and y 65–675) and scaled into the logo's box. Each volume is cut into
  // strips, one per mark of its colour, overlapping slightly so no seams show. Square-cornered.
  const CSAIL_SCALE = (RIGHT - LEFT) / (1098 - 22);
  const fromCsail = ([x, y]: Point): Point => [LEFT + (x - 22) * CSAIL_SCALE, TOP + (y - 65) * CSAIL_SCALE];
  const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const traced = (tl: Point, tr: Point, br: Point, bl: Point): Quad => ({
    p: [fromCsail(tl), fromCsail(tr), fromCsail(br), fromCsail(bl)],
    r: 0
  });

  function strips([tl, tr, br, bl]: Point[], n: number): Quad[] {
    const overlap = 0.03;
    return Array.from({ length: n }, (_, k) => {
      const t0 = Math.max(0, k / n - overlap);
      const t1 = Math.min(1, (k + 1) / n + overlap);
      return traced(mix(tl, tr, t0), mix(tl, tr, t1), mix(bl, br, t1), mix(bl, br, t0));
    });
  }

  // Orange: a wall receding to the right, tapering as its top and bottom converge. It runs on
  // under the yellow, whose left edge it meets at x ≈ 530 (top) and 410 (bottom).
  const orange = strips([[22, 217], [542, 250], [422, 575], [82, 642]], 3);
  // Yellow: a frustum, its left edge leaning in and its right edge upright. Its curved top and
  // bottom are approximated by the two halves' peaked top and dipped bottom. It runs on under
  // the grey.
  const yellow: Quad[] = [
    traced([552, 188], [708, 157], [613, 648], [398, 605]),
    traced([702, 157], [870, 185], [870, 610], [607, 648])
  ];
  // Grey: a tall shard, upright on its left, its top sloping down and its right edge leaning out.
  const grey = strips([[862, 65], [1098, 142], [987, 640], [862, 675]], 5);
  const stata: Quad[] = [...orange, ...yellow, ...grey];

  const barChart = bars([...indices].sort((a, b) => centerX(a) - centerX(b)));
  const sortedBarChart = bars([...indices].sort((a, b) => values[b] - values[a]));
  const LAYOUTS = [letters, barChart, sortedBarChart, stata, bubbles];

  const STEP = 2500; // how long (ms) the loop shows each layout

  const springs = letters.map((quad) => new Spring(quad, { stiffness: 0.12, damping: 0.42 }));
  let layout = $state(0);
  // The bar charts stand on a ground line.
  const onGround = $derived(LAYOUTS[layout] === barChart || LAYOUTS[layout] === sortedBarChart);

  // A quadrilateral's outline, each corner rounded by a curve that is a circular arc on a
  // rectangle (so a square with r = half its side is a circle).
  const KAPPA = 0.5523;
  function outline({ p, r }: Quad) {
    const corners = p.map((c, i) => {
      const prev = p[(i + 3) % 4];
      const next = p[(i + 1) % 4];
      const toPrev = Math.hypot(prev[0] - c[0], prev[1] - c[1]);
      const toNext = Math.hypot(next[0] - c[0], next[1] - c[1]);
      const cut = Math.max(0, Math.min(r, toPrev / 2, toNext / 2));
      const a = mix(c, prev, toPrev ? cut / toPrev : 0); // where the curve leaves the incoming edge
      const b = mix(c, next, toNext ? cut / toNext : 0); // where it joins the outgoing edge
      return { a, b, c1: mix(a, c, KAPPA), c2: mix(b, c, KAPPA) };
    });
    const f = (pt: Point) => `${pt[0].toFixed(2)} ${pt[1].toFixed(2)}`;
    let d = `M${f(corners[0].b)}`;
    for (let i = 1; i <= 4; i++) {
      const { a, b, c1, c2 } = corners[i % 4];
      d += `L${f(a)}C${f(c1)} ${f(c2)} ${f(b)}`;
    }
    return d + 'Z';
  }

  let reducedMotion = $state(false);
  let ready = $state(false);
  let scrolled = $state(false);

  let staggers: ReturnType<typeof setTimeout>[] = [];

  function goTo(next: number) {
    layout = next;
    staggers.forEach(clearTimeout);
    staggers = LAYOUTS[next].map((quad, i) => setTimeout(() => springs[i].set(quad), i * 30));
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
    class="transition-opacity duration-500" opacity={onGround ? 1 : 0}
  />

  {#each springs as spring, i}
    <path d={outline(spring.current)} fill={MARKS[i].color} />
  {/each}
</svg>
