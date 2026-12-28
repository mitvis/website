import type { Attachment } from 'svelte/attachments';

// Plays a muted, looping video only while it's on screen, in place of the autoplay attribute,
// which makes the browser download every video on the page as soon as it loads. Pair with
// preload="none" so nothing downloads until the video is about to scroll into view, and with a
// poster so it isn't blank until then (and without JavaScript, when it never plays).
export function playWhenVisible(): Attachment<HTMLVideoElement> {
  return (video) => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        // play() rejects if the browser refuses to autoplay (e.g., iOS Low Power Mode); the
        // poster stays up instead.
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      // Start loading a little before the video scrolls into view.
      { rootMargin: '200px 0px' }
    );
    observer.observe(video);
    return () => observer.disconnect();
  };
}
