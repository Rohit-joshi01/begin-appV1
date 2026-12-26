import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { cx } from '~/lib/cx';
import { CAST } from './cast';
import { BOARD_SLOTS, BOARD_START, SAY, TRAY, type BoardAsk, type PinnedNote } from './content';
import { Folk } from './folk';
import { animate, EASE_POP, isWide, motion, stride } from './motion';
import { RevealTitle } from './RevealTitle';
import l from './landing.module.css';
import s from './board.module.css';

interface Drag {
  ask: BoardAsk;
  x: number;
  y: number;
  over: boolean;
}

/** Keeps a dropped note inside the board (percentages of its width and height). */
export function dropPosition(
  px: number,
  py: number,
  board: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  const noteW = 28; // % of the board width a note takes
  const noteH = 38;
  const x = ((px - board.left) / board.width) * 100 - noteW / 2;
  const y = ((py - board.top) / board.height) * 100 - noteH / 3;
  return {
    x: Math.round(Math.min(100 - noteW - 2, Math.max(2, x))),
    y: Math.round(Math.min(100 - noteH - 2, Math.max(4, y))),
  };
}

/** Where a note or the drop outline sits; the stylesheet picks the phone or the wide position. */
function place({ x, y, phone }: Pick<PinnedNote, 'x' | 'y' | 'phone'>): CSSProperties {
  return {
    '--x': `${String(x)}%`,
    '--y': `${String(y)}%`,
    '--phone-x': `${String(phone?.x ?? x)}%`,
    '--phone-y': `${String(phone?.y ?? y)}%`,
  } as CSSProperties;
}

/** The first spot no note is covering, so pinned notes don't pile up. */
function freeSlot(notes: PinnedNote[]) {
  const at = (n: Pick<PinnedNote, 'x' | 'y' | 'phone'>) => (isWide() ? n : (n.phone ?? n));
  const open = BOARD_SLOTS.find((slot) =>
    notes.every((n) => Math.abs(at(n).x - at(slot).x) > 27 || Math.abs(at(n).y - at(slot).y) > 27),
  );
  return open ?? BOARD_SLOTS[notes.length % BOARD_SLOTS.length] ?? { x: 69, y: 48, tilt: 3 };
}

/** Beat 3: pin your ask on the campus board (DESIGN.md §5.3). */
export function CampusBoard() {
  const [notes, setNotes] = useState<PinnedNote[]>(BOARD_START);
  const [used, setUsed] = useState<string[]>([]);
  const [latest, setLatest] = useState<{ ask: BoardAsk; noteId: string; tilt: number } | null>(
    null,
  );
  const [drag, setDrag] = useState<Drag | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const outline = useRef<HTMLSpanElement>(null);
  const press = useRef<{ id: string; x: number; y: number; dragged: boolean } | null>(null);
  const skipClick = useRef(false);
  const pins = useRef(0);

  const pin = (ask: BoardAsk, at?: { x: number; y: number }) => {
    if (used.includes(ask.id)) return;
    const slot = freeSlot(notes);
    pins.current += 1;
    const id = `${ask.id}-${String(pins.current)}`;
    const note: PinnedNote = {
      id,
      text: ask.text,
      meta: `You · ${ask.hours}`,
      ...(at ?? { x: slot.x, y: slot.y, phone: slot.phone }),
      tilt: slot.tilt,
      mine: true,
    };
    setNotes((n) => [...n, note]);
    setUsed((u) => [...u, ask.id]);
    setLatest({ ask, noteId: id, tilt: note.tilt });
  };

  const clear = () => {
    setNotes(BOARD_START);
    setUsed([]);
    setLatest(null);
  };

  // A pinned note lands; then the two people who can help walk over and reply.
  useEffect(() => {
    if (!latest) return;
    return animate(board.current?.parentElement ?? null, () => {
      const { gsap } = motion();
      const note = board.current?.querySelector(`[data-note-id="${latest.noteId}"]`);
      if (note) {
        gsap.fromTo(
          note,
          { scale: 1.18, rotation: -12 },
          { scale: 1, rotation: latest.tilt, duration: 0.55, ease: EASE_POP },
        );
      }
      const width = strip.current?.offsetWidth ?? 600;
      strip.current?.querySelectorAll<HTMLElement>('[data-helper]').forEach((el, i) => {
        const from = i === 0 ? -width * 0.45 : width * 0.45;
        const svg = el.querySelector('svg');
        gsap.fromTo(
          el,
          { x: from },
          {
            x: 0,
            duration: 2.2,
            delay: i * 0.25,
            ease: 'power1.inOut',
            onUpdate() {
              stride(svg, Number(gsap.getProperty(el, 'x')));
            },
          },
        );
      });
      gsap.fromTo(
        strip.current?.querySelectorAll('[data-reply]') ?? [],
        { scale: 0.6, opacity: 0, y: 8 },
        { scale: 1, opacity: 1, y: 0, duration: 0.45, delay: 2.4, stagger: 0.15, ease: EASE_POP },
      );
    });
  }, [latest]);

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>, ask: BoardAsk) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    press.current = { id: ask.id, x: e.clientX, y: e.clientY, dragged: false };
    skipClick.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const inside = (el: Element | null, x: number, y: number) => {
    const r = el?.getBoundingClientRect();
    return Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  };
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>, ask: BoardAsk) => {
    const p = press.current;
    if (!p || p.id !== ask.id) return;
    if (!p.dragged && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
    p.dragged = true;
    setDrag({ ask, x: e.clientX, y: e.clientY, over: inside(board.current, e.clientX, e.clientY) });
  };
  // The press ends here, not in the click: dropping a note disables its button, and a disabled
  // button gets no click, so the note would go on following the cursor.
  const endDrag = () => {
    press.current = null;
    setDrag(null);
  };
  const onUp = (e: ReactPointerEvent<HTMLButtonElement>, ask: BoardAsk) => {
    const dragged = press.current?.dragged;
    endDrag();
    if (!dragged) return;
    skipClick.current = true;
    const { clientX: x, clientY: y } = e;
    if (!board.current || !inside(board.current, x, y)) return;
    // Let go inside the outline and the note takes that spot; anywhere else, it stays put.
    pin(
      ask,
      inside(outline.current, x, y)
        ? undefined
        : dropPosition(x, y, board.current.getBoundingClientRect()),
    );
  };

  const helpers = latest?.ask.helpers;

  return (
    <section
      id="how-it-works"
      className={s.section}
      data-say={SAY.board}
      aria-labelledby="board-title"
    >
      <div className={l.wrap}>
        <RevealTitle
          id="board-title"
          className={l.title}
          lines={['Pin your ask on the campus board.']}
        />
        <p className={l.lede}>
          Drag a note onto the board, or tap it. People nearby who can help see it and walk over.
        </p>

        <div className={s.grid}>
          <div className={s.tray}>
            <p className={s.trayLabel}>Example asks · drag one, or tap it</p>
            <ul className={s.trayList}>
              {TRAY.map((ask, i) => {
                const isUsed = used.includes(ask.id);
                return (
                  <li key={ask.id}>
                    <button
                      type="button"
                      className={cx(s.trayNote, i === 0 && s.trayFirst, isUsed && s.trayUsed)}
                      disabled={isUsed}
                      aria-label={isUsed ? `Pinned: ${ask.text}` : `Pin to the board: ${ask.text}`}
                      onPointerDown={(e) => {
                        onDown(e, ask);
                      }}
                      onPointerMove={(e) => {
                        onMove(e, ask);
                      }}
                      onPointerUp={(e) => {
                        onUp(e, ask);
                      }}
                      onPointerCancel={endDrag}
                      onLostPointerCapture={endDrag}
                      onClick={(e) => {
                        // The click that follows a drag is not a tap. Keyboard clicks have detail 0.
                        const afterDrag = skipClick.current && e.detail !== 0;
                        skipClick.current = false;
                        if (!afterDrag) pin(ask);
                      }}
                    >
                      <span className={s.noteText}>{ask.text}</span>
                      <span className={s.noteMeta}>{isUsed ? 'Pinned' : ask.hours}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={s.boardCol}>
            <div ref={board} className={s.board} role="group" aria-label="Campus noticeboard">
              <span className={s.boardLabel}>Noticeboard · Hostel block C</span>
              {notes.map((n) => (
                <div
                  key={n.id}
                  data-note-id={n.id}
                  className={cx(s.note, n.mine && s.mine)}
                  style={{ ...place(n), transform: `rotate(${String(n.tilt)}deg)` }}
                >
                  <span className={s.pin} aria-hidden="true" />
                  <span className={s.pinnedText}>{n.text}</span>
                  <span className={s.noteMeta}>{n.meta}</span>
                </div>
              ))}
              {drag?.over && (
                <span
                  ref={outline}
                  className={s.dropHere}
                  style={place(freeSlot(notes))}
                  aria-hidden="true"
                />
              )}
            </div>

            <div ref={strip} className={s.strip} aria-live="polite">
              {helpers ? (
                <>
                  <p className="visually-hidden">
                    Pinned. {CAST[helpers[0].who].name} and {CAST[helpers[1].who].name} can help.
                  </p>
                  {helpers.map((h, i) => (
                    <div key={h.who} className={cx(s.helper, i === 1 && s.helperRight)}>
                      <div className={s.reply} data-reply="">
                        <strong>
                          {CAST[h.who].name} · {h.place}, {h.away}
                        </strong>
                        {h.reply}
                      </div>
                      <div data-helper="">
                        <Folk who={h.who} className={s.helperFolk} />
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <p className={s.stripEmpty}>Pin an ask and see who walks over.</p>
              )}
              <span className={s.stripGround} aria-hidden="true" />
            </div>

            {used.length > 0 && (
              <button type="button" className={s.clear} onClick={clear}>
                Clear the board
              </button>
            )}
          </div>
        </div>
      </div>

      {drag && (
        <div
          className={cx(s.note, s.mine, s.ghost)}
          style={{ left: drag.x, top: drag.y }}
          data-drag-note=""
          aria-hidden="true"
        >
          <span className={s.noteText}>{drag.ask.text}</span>
        </div>
      )}
    </section>
  );
}
