import type { Attachment } from 'svelte/attachments';

// Plays a muted, looping video only while it's on screen, in place of the autoplay attribute,
// which makes the browser download every video on the page as soon as it loads. Pair with
// preload="none" so nothing downloads until the video is about to scroll into view, and with a
// poster so it isn't blank until then (and without JavaScript, when it never plays).
// Pass enabled = false to hold it paused. onBlocked runs if the browser refuses to autoplay
// (e.g., iOS Low Power Mode); the poster stays up instead.
export function playWhenVisible(enabled = true, onBlocked?: () => void): Attachment<HTMLVideoElement> {
  return (video) => {
    if (!enabled) {
      video.pause();
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // play() also rejects when pause() interrupts it, which isn't a refusal
          video.play().catch((err) => err.name === 'NotAllowedError' && onBlocked?.());
        } else video.pause();
      },
      // Start loading a little before the video scrolls into view.
      { rootMargin: '200px 0px' }
    );
    observer.observe(video);
    return () => observer.disconnect();
  };
}
