import { useEffect, useRef, type RefObject } from 'react';

/** Closer to the end than this still counts as reading the newest message. */
const NEAR_END_PX = 80;

/**
 * Keeps a chat on its newest message while the reader is at the end: also when the typing box
 * grows with each line, or the chat itself changes size. Scrolling up lets go.
 */
export function useStickToBottom(
  scroller: RefObject<HTMLElement | null>,
  foot: RefObject<HTMLElement | null>,
) {
  const stick = useRef(true);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => {
      stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END_PX;
    };
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    el.addEventListener('scroll', onScroll, { passive: true });
    ro.observe(el);
    if (foot.current) ro.observe(foot.current);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [scroller, foot]);
  return stick;
}

/** Scrolls the page just enough to show the whole chat, composer included, once it has opened. */
export function useBringIntoView(chat: RefObject<HTMLElement | null>, ready = true) {
  useEffect(() => {
    if (ready) chat.current?.scrollIntoView({ block: 'nearest' });
  }, [chat, ready]);
}
