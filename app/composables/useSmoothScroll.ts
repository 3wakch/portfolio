import { onMounted, onUnmounted, type Ref } from "vue";

interface SmoothScrollOptions {
  /** 0 to 1. Lower = floatier and slower to settle, higher = snappier. */
  ease?: number;
  /** Multiplier for how far one wheel tick scrolls. */
  speed?: number;
  /**
   * CSS selector of the repeated groups inside the element, e.g.
   * ".modal-shots-group". When the element contains two identical groups
   * (original + duplicate), scrolling loops endlessly in both directions.
   */
  loopGroups?: string;
  /**
   * Element that listens for the wheel. Defaults to the scrolled element
   * itself. Pass a larger element (e.g. the whole modal) so the wheel scrolls
   * the content no matter where the cursor is inside it.
   */
  listenOn?: Ref<HTMLElement | null>;
}

interface Loop {
  /** scrollTop value where the safe loop band starts */
  start: number;
  /** height of one group (including the gap after it) */
  period: number;
}

const mod = (n: number, m: number) => ((n % m) + m) % m;

/**
 * Smooth, eased wheel / trackpad scrolling for a scrollable element, with an
 * optional endless loop.
 *
 * - The wheel sets a target and every frame scrollTop glides toward it.
 * - Touch, scrollbar drag and keyboard stay native. In loop mode they are
 *   wrapped back into the loop band on scroll, so they loop too.
 * - If there is nothing to scroll (e.g. on mobile, where the whole panel
 *   scrolls instead), the wheel is left alone.
 */
export function useSmoothScroll(
  el: Ref<HTMLElement | null>,
  { ease = 0.1, speed = 1, loopGroups, listenOn }: SmoothScrollOptions = {}
) {
  let target = 0;
  let current = 0;
  let raf = 0;
  let loop: Loop | null = null;
  let wheelNode: HTMLElement | null = null;

  /**
   * Finds the loop band. View at scrollTop `s` looks identical to the view at
   * `s + period` as long as both lie inside the two repeated groups, so the
   * band is centred in the space that leaves. Returns null when the loop
   * can't work (no duplicate, hidden duplicate, group shorter than viewport).
   */
  function measure(): Loop | null {
    const node = el.value;
    if (!node || !loopGroups) return null;

    const groups = node.querySelectorAll<HTMLElement>(loopGroups);
    const first = groups.item(0);
    const second = groups.item(1);
    if (!first || !second) return null;

    const firstTop = first.getBoundingClientRect().top;
    const period = second.getBoundingClientRect().top - firstTop;
    if (period <= node.clientHeight + 2) return null; // also covers display:none

    const contentTop =
      firstTop - node.getBoundingClientRect().top + node.scrollTop;

    return {
      start: contentTop + (period - node.clientHeight) / 2,
      period,
    };
  }

  const wrap = (value: number) =>
    loop ? loop.start + mod(value - loop.start, loop.period) : value;

  function tick() {
    const node = el.value;
    if (!node) {
      raf = 0;
      return;
    }

    current += (target - current) * ease;
    const done = Math.abs(target - current) < 0.5;
    if (done) current = target;

    node.scrollTop = wrap(current);

    if (done) {
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function onWheel(event: WheelEvent) {
    const node = el.value;
    if (!node || event.ctrlKey) return; // ctrl + wheel is browser zoom

    if (!raf) loop = measure(); // re-measure while idle (layout may change)

    const max = node.scrollHeight - node.clientHeight;
    if (!loop && max <= 0) return; // nothing to scroll here

    event.preventDefault();

    // Start from the real position when idle (the user may have used the
    // scrollbar or keyboard in between).
    if (!raf) {
      current = node.scrollTop;
      target = current;
    }

    // Normalise line / page based wheels to pixels.
    const delta =
      event.deltaMode === 1
        ? event.deltaY * 32
        : event.deltaMode === 2
          ? event.deltaY * node.clientHeight
          : event.deltaY;

    target += delta * speed;
    if (!loop) target = Math.min(max, Math.max(0, target));

    if (!raf) raf = requestAnimationFrame(tick);
  }

  // Native scrolling (scrollbar, keyboard, touch): keep it inside the band.
  function onScroll() {
    const node = el.value;
    if (!node || raf) return;

    loop = measure();
    if (!loop) return;

    const s = node.scrollTop;
    if (s < loop.start || s >= loop.start + loop.period) {
      node.scrollTop = wrap(s);
    }
  }

  onMounted(() => {
    const node = el.value;
    if (!node) return;

    // passive: false is required so preventDefault() works.
    wheelNode = listenOn?.value ?? node;
    wheelNode.addEventListener("wheel", onWheel, { passive: false });
    node.addEventListener("scroll", onScroll, { passive: true });

    // Start in the middle of the loop so you can scroll up right away.
    loop = measure();
    if (loop) node.scrollTop = loop.start;
  });

  onUnmounted(() => {
    wheelNode?.removeEventListener("wheel", onWheel);
    wheelNode = null;
    el.value?.removeEventListener("scroll", onScroll);
    cancelAnimationFrame(raf);
    raf = 0;
  });

  /** Jump back to the start of the loop (e.g. after the content changed). */
  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;

    const node = el.value;
    if (!node) return;

    loop = measure();
    node.scrollTop = loop ? loop.start : 0;
    current = target = node.scrollTop;
  }

  return { reset };
}