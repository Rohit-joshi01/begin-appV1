import {
  ChevronLeft,
  FileText,
  Mic,
  Paperclip,
  Phone as PhoneIcon,
  Video,
  Camera,
  Smile,
  ChevronDown,
  Signal,
  Wifi,
  BatteryFull,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cx } from '~/lib/cx';
import { useCompanion } from './companion';
import { AFTER_ASK, ASK_TEXT, BEFORE_ASK, SAY, type ChatMessage } from './content';
import { Folk } from './folk';
import { animate, motion, SCRUB } from './motion';
import l from './Landing.module.css';
import s from './lost.module.css';

/** Headline words before and after the scroll fills them in. */
const FADED = { color: '#d6d6d2' };
const INK = { color: '#141414' };

function Bubble({ m, arriving }: { m: ChatMessage; arriving?: boolean }) {
  return (
    <div className={s.row} data-arrive={arriving ? '' : undefined}>
      <div className={cx(s.bubble, s.in, m.reaction && s.hasReaction)}>
        <span className={cx(s.sender, s[m.tone])}>{m.from}</span>
        {m.kind === 'pdf' ? (
          <span className={s.pdf}>
            <FileText size={22} strokeWidth={1.6} aria-hidden="true" />
            <span>
              {m.text}.pdf
              <small>PDF · 2 pages</small>
            </span>
          </span>
        ) : m.kind === 'voice' ? (
          <span className={s.voice}>
            <span className={s.play} aria-hidden="true" />
            <span className={s.wave} aria-hidden="true">
              {Array.from({ length: 22 }, (_, i) => (
                <i key={i} style={{ height: `${String(4 + ((i * 7) % 13))}px` }} />
              ))}
            </span>
            <span className={s.voiceLen}>{m.text}</span>
          </span>
        ) : m.kind === 'deleted' ? (
          <em className={s.deleted}>This message was deleted</em>
        ) : (
          <span className={s.text}>{m.text}</span>
        )}
        <span className={s.time}>{m.time}</span>
        {m.reaction && <span className={s.reaction}>{m.reaction}</span>}
      </div>
    </div>
  );
}

/** An iPhone showing a WhatsApp class group, drawn to look like the app (DESIGN.md §2.1.2). */
function Phone() {
  return (
    <div className={s.phone} data-phone="">
      <div className={s.screen}>
        <div className={s.status} aria-hidden="true">
          <span>9:41</span>
          <span className={s.island} />
          <span className={s.statusIcons}>
            <Signal size={14} />
            <Wifi size={14} />
            <BatteryFull size={18} />
          </span>
        </div>
        <div className={s.header}>
          <ChevronLeft size={22} aria-hidden="true" />
          <span className={s.unread}>12</span>
          <span className={s.groupAvatar} aria-hidden="true">
            CSE
          </span>
          <span className={s.headText}>
            <strong>CSE 2nd year</strong>
            <span className={s.subtitle}>
              <span data-sub="members">Rohit, Ananya, Kiran, Priya, Sam, You</span>
              <span data-sub="one" className={s.typing}>
                Kiran is typing…
              </span>
              <span data-sub="two" className={s.typing}>
                Priya and Sam are typing…
              </span>
            </span>
          </span>
          <Video size={20} aria-hidden="true" />
          <PhoneIcon size={18} aria-hidden="true" />
        </div>
        <div className={s.chat}>
          <div className={s.list} data-list="">
            <span className={s.chip}>Today</span>
            <span className={cx(s.chip, s.system)}>Rohit added you</span>
            {BEFORE_ASK.map((m, i) => (
              <Bubble key={`b${String(i)}`} m={m} />
            ))}
            <div className={cx(s.row, s.rowOut)} data-ask="">
              <div className={cx(s.bubble, s.out)}>
                <span className={s.text}>{ASK_TEXT}</span>
                <span className={s.time}>
                  9:41 <span className={s.ticks}>✓✓</span>
                </span>
              </div>
            </div>
            <span className={cx(s.chip, s.unreadChip)}>12 unread messages</span>
            {AFTER_ASK.map((m, i) => (
              <Bubble key={`a${String(i)}`} m={m} arriving />
            ))}
          </div>
          <span className={s.jump} data-jump="" aria-hidden="true">
            <ChevronDown size={20} />
            <span>13</span>
          </span>
        </div>
        <div className={s.composer} aria-hidden="true">
          <span className={s.field}>
            <Smile size={20} />
            <span>Message</span>
            <Paperclip size={18} />
            <Camera size={18} />
          </span>
          <span className={s.mic}>
            <Mic size={20} />
          </span>
        </div>
      </div>
    </div>
  );
}

/** Beat 2: your ask gets buried in the class group, then becomes a note you can pin (§5.2). */
export function LostAsk() {
  const { who } = useCompanion();
  const root = useRef<HTMLElement>(null);
  // The pinned, scrubbed version needs motion and room for the phone: a wide screen, or a narrow
  // one tall enough to stack the headline over it. Otherwise the settled version.
  const [live, setLive] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(
      '(prefers-reduced-motion: no-preference) and ((min-width: 768px) or (min-height: 640px))',
    );
    const sync = () => {
      setLive(media.matches);
    };
    sync();
    media.addEventListener('change', sync);
    return () => {
      media.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!live) return;
    return animate(root.current, () => {
      const { gsap } = motion();
      const list = root.current?.querySelector<HTMLElement>('[data-list]');
      const ask = root.current?.querySelector<HTMLElement>('[data-ask]');
      if (!list || !ask) return;
      // The list is anchored to the bottom of the chat (newest message last, the ask buried off
      // the top): that is the settled state. The scrub starts with the list pushed down so your
      // ask is the last thing on screen, and lets the new messages push it away.
      const startY = () => Math.max(0, list.offsetHeight - (ask.offsetTop + ask.offsetHeight) - 12);
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
          invalidateOnRefresh: true,
        },
      });
      tl.fromTo(list, { y: startY }, { y: 0, duration: 0.7 }, 0)
        .from('[data-arrive]', { y: 24, opacity: 0, stagger: 0.04, duration: 0.12 }, 0.02)
        .fromTo('[data-sub="members"]', { opacity: 1 }, { opacity: 0, duration: 0.02 }, 0.12)
        .fromTo('[data-sub="one"]', { opacity: 0 }, { opacity: 1, duration: 0.02 }, 0.12)
        .to('[data-sub="one"]', { opacity: 0, duration: 0.02 }, 0.42)
        .fromTo('[data-sub="two"]', { opacity: 0 }, { opacity: 1, duration: 0.02 }, 0.42)
        .fromTo(
          '[data-jump]',
          { opacity: 0, scale: 0.6 },
          { opacity: 1, scale: 1, duration: 0.06 },
          0.25,
        )
        .fromTo(
          '[data-phone]',
          { opacity: 1, scale: 1 },
          { opacity: 0.4, scale: 0.97, duration: 0.06 },
          0.72,
        )
        .fromTo(
          '[data-note]',
          { x: 280, y: -220, scale: 0.45, rotation: 8, opacity: 0 },
          { x: 0, y: 0, scale: 1, rotation: -6, opacity: 1, duration: 0.14, ease: 'power3.out' },
          0.72,
        )
        .to('[data-copy="idea"]', { y: -40, opacity: 0, duration: 0.08 }, 0.76)
        .fromTo(
          '[data-copy="pin"]',
          { y: 40, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.1 },
          0.82,
        );
      // The headline fills from grey to ink. One tween per word, not a stagger: a stagger only
      // greys the first word up front and leaves the rest in ink until their turn.
      gsap.utils.toArray<HTMLElement>('[data-fill] [data-word]').forEach((word, i) => {
        tl.fromTo(word, FADED, { ...INK, duration: 0.04 }, 0.02 + i * 0.04);
      });
    });
  }, [live]);

  // Stacked under the headline (≤ 900 px) the phone gets what height is left, so it is scaled to
  // fit that room rather than run off the bottom of the stage. Wider, the factor stays 1.
  useEffect(() => {
    if (!live) return;
    const device = root.current?.querySelector<HTMLElement>('[data-device]');
    const phone = device?.querySelector<HTMLElement>('[data-phone]');
    if (!device || !phone) return;
    const fit = () => {
      const room = device.clientHeight / Math.max(1, phone.offsetHeight);
      device.style.setProperty('--phone-fit', String(Math.min(1, room)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(device);
    return () => {
      ro.disconnect();
      device.style.removeProperty('--phone-fit');
    };
  }, [live]);

  // Without the pinned stage the same words fill as the title rises up the screen.
  useEffect(() => {
    if (live) return;
    return animate(root.current, () => {
      const { gsap } = motion();
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '[data-fill]',
          start: 'top 75%',
          end: 'top 35%',
          scrub: SCRUB,
        },
      });
      gsap.utils.toArray<HTMLElement>('[data-fill] [data-word]').forEach((word, i) => {
        tl.fromTo(word, FADED, { ...INK, duration: 1 }, i);
      });
    });
  }, [live]);

  return (
    <section
      id="lost"
      ref={root}
      className={cx(s.lost, live && s.live)}
      data-say={SAY.lost}
      aria-labelledby="lost-title"
    >
      <div className={s.stage}>
        <div className={cx(l.wrap, s.grid)}>
          <div className={s.copy}>
            <div className={s.copyBlock} data-copy="idea">
              <h2 id="lost-title" className={s.kinetic}>
                <span className="visually-hidden">You have the idea. Not the team.</span>
                <span aria-hidden="true" data-fill="">
                  <span data-word="">You</span> <span data-word="">have</span>{' '}
                  <span data-word="">the</span> <span data-word="">idea.</span>
                  <br />
                  <span data-word="">Not</span> <span data-word="">the</span>{' '}
                  <span data-word="">team.</span>
                </span>
              </h2>
              <p className={l.lede}>
                So you post in the class group. Keep scrolling and watch what happens to it.
              </p>
            </div>
            <div className={cx(s.copyBlock, s.pinCopy)} data-copy="pin">
              <h3 className={s.kinetic}>Pin it where people can see it.</h3>
              <p className={l.lede}>
                On Begin your ask does not scroll away. It stays up until the right person sees it.
              </p>
            </div>
            <Folk who={who} className={s.folk} />
          </div>
          <div className={s.device} data-device="">
            <Phone />
            <div className={s.note} data-note="">
              <span className={s.noteLabel}>Your ask</span>
              {ASK_TEXT}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
