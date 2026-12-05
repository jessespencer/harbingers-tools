import { useEffect, useState } from 'react';

const MAX_SCALE = 2.25;
// .rack-empty's min-height at scale 1 (index.css)
const EMPTY_SLOT_H = 44;

/**
 * How big to draw the rack: the largest scale (1–2.25) at which a rack holding
 * ONE bay fits both the width of its scroller and the height left between the
 * header and the footer. It's sized for one bay on purpose: adding a bay never
 * shrinks the others, the stack just grows and the page scrolls. Below 1 it
 * stays at 1 and the rack scrolls sideways instead (phones).
 *
 * Every rack size is a multiple of --s, so the rack's size at scale 1 is its
 * current size divided by the current scale. The space available never depends
 * on the rack itself, so this settles instead of feeding back.
 */
export function useRackScale(scrollerRef, rackRef, footerId) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const rack = rackRef.current;
    const main = scroller?.parentElement;
    if (!scroller || !rack || !main) return;

    const measure = () => {
      const footer = document.getElementById(footerId);
      const cs = getComputedStyle(scroller);
      const availW = scroller.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const availH = window.innerHeight - main.offsetTop - (footer?.offsetHeight ?? 0)
        - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const current = parseFloat(rack.style.getPropertyValue('--s')) || 1;
      const baseW = rack.offsetWidth / current;
      // a one-bay rack: the frame's padding, the first bay, and the empty slot under it.
      // The slot is counted even when the rack is full and it's gone, so the size never jumps
      const fs = getComputedStyle(rack);
      const firstBay = rack.querySelector('.rack-unit');
      const oneBayH = parseFloat(fs.paddingTop) + parseFloat(fs.paddingBottom)
        + (firstBay?.offsetHeight ?? 0)
        + parseFloat(fs.rowGap) + EMPTY_SLOT_H * current;
      const baseH = oneBayH / current;
      if (!baseW || !baseH) return;
      const fits = Math.min(availW / baseW, availH / baseH);
      // round down so rounding never tips it into overflow
      const next = Math.floor(Math.min(MAX_SCALE, Math.max(1, fits)) * 100) / 100;
      setScale((s) => (Math.abs(s - next) < 0.01 ? s : next));
    };

    // fires once on observe, then on any resize: window, fonts loading, a bay added
    const ro = new ResizeObserver(measure);
    ro.observe(scroller);
    ro.observe(rack);
    ro.observe(document.body);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [scrollerRef, rackRef, footerId]);

  return scale;
}
