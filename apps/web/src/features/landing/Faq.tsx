import { Plus } from 'lucide-react';
import { useRef, useState, type KeyboardEvent } from 'react';
import { cx } from '~/lib/cx';
import { FAQ, FAQ_TABS, SAY } from './content';
import { Folk } from './folk';
import { RevealTitle } from './RevealTitle';
import l from './Landing.module.css';
import s from './faq.module.css';

/** FAQ: tabs plus an accordion, one answer open at a time (DESIGN.md §5.8). */
export function Faq() {
  const [tab, setTab] = useState<(typeof FAQ_TABS)[number]>('All');
  const list = FAQ.filter((f) => tab === 'All' || f.topic === tab);
  const [open, setOpen] = useState<string | null>(FAQ[0]?.q ?? null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const choose = (t: (typeof FAQ_TABS)[number]) => {
    setTab(t);
    setOpen(FAQ.find((f) => t === 'All' || f.topic === t)?.q ?? null);
  };
  const onKey = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + FAQ_TABS.length) % FAQ_TABS.length;
    const t = FAQ_TABS[next];
    if (t) choose(t);
    tabs.current[next]?.focus();
  };

  return (
    <section id="questions" className={s.section} data-say={SAY.faq} aria-labelledby="faq-title">
      <div className={cx(l.wrap, s.grid)}>
        <div className={s.intro}>
          <RevealTitle id="faq-title" className={l.title} lines={['Questions people ask first.']} />
          <p className={l.lede}>
            The short answers. If yours is not here, ask the first person who says hello. They asked
            it too.
          </p>
          <div className={s.folk} aria-hidden="true">
            <Folk who="isha" className={s.folkArt} />
            <Folk who="farhan" className={s.folkArt} />
            <span className={s.ground} />
          </div>
        </div>

        <div>
          <div role="tablist" aria-label="Question topics" className={s.tabs}>
            {FAQ_TABS.map((t, i) => (
              <button
                key={t}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`faq-tab-${String(i)}`}
                aria-selected={tab === t}
                aria-controls="faq-panel"
                tabIndex={tab === t ? 0 : -1}
                className={cx(s.tab, tab === t && s.tabOn)}
                onClick={() => {
                  choose(t);
                }}
                onKeyDown={(e) => {
                  onKey(e, i);
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <ul
            id="faq-panel"
            role="tabpanel"
            aria-labelledby={`faq-tab-${String(FAQ_TABS.indexOf(tab))}`}
            className={s.list}
          >
            {list.map((f) => {
              const isOpen = open === f.q;
              const id = `faq-a-${String(FAQ.indexOf(f))}`;
              return (
                <li key={f.q} className={cx(s.item, isOpen && s.open)}>
                  <h3 className={s.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={id}
                      onClick={() => {
                        setOpen(isOpen ? null : f.q);
                      }}
                    >
                      {f.q}
                      <span className={s.icon} aria-hidden="true">
                        <Plus size={20} strokeWidth={1.75} />
                      </span>
                    </button>
                  </h3>
                  <div id={id} className={s.a} inert={!isOpen}>
                    <div>
                      <p>{f.a}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
