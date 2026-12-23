import type { Attachment } from 'svelte/attachments';

// Marks a scroll container with data-scrolled (scrolled away from the start) and data-at-end
// (scrolled to the end, or nothing to scroll), which the fade-y and fade-x utilities in app.css
// use to show a fade only on edges with more content beyond them. Without JavaScript, neither
// attribute is set, so only the end fade shows.
export function fadeEdges(axis: 'x' | 'y' = 'y'): Attachment<HTMLElement> {
  return (node) => {
    const update = () => {
      const [position, size, visible] = axis === 'x'
        ? [node.scrollLeft, node.scrollWidth, node.clientWidth]
        : [node.scrollTop, node.scrollHeight, node.clientHeight];
      node.toggleAttribute('data-scrolled', position > 1);
      node.toggleAttribute('data-at-end', position + visible >= size - 1);
    };

    // The content's size changes as images load, the container resizes, or items reorder.
    const resizes = new ResizeObserver(update);
    const observeChildren = () => {
      resizes.disconnect();
      resizes.observe(node);
      for (const child of node.children) resizes.observe(child);
    };
    const mutations = new MutationObserver(() => {
      observeChildren();
      update();
    });

    observeChildren();
    mutations.observe(node, { childList: true });
    node.addEventListener('scroll', update, { passive: true });
    update();

    return () => {
      resizes.disconnect();
      mutations.disconnect();
      node.removeEventListener('scroll', update);
    };
  };
}
