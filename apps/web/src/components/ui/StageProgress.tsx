import { STAGES } from '~/lib/venture-format';
import { cx } from '~/lib/cx';
import { Character } from '../illustrations/Character';
import styles from './StageProgress.module.css';

/** Four-segment progress: Idea → Building MVP → Launched → Has users, as in Open calls. */
export function StageProgress({
  index,
  label = 'How far the venture is',
}: {
  index: number;
  label?: string;
}) {
  const current = STAGES[index] ?? STAGES[0];
  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <span className={styles.label}>{label}</span>
      </div>
      <div className={styles.row}>
        <strong>{current}</strong>
        <span className={styles.step}>
          Step {index + 1} of {STAGES.length}
        </span>
      </div>
      <div
        className={styles.bars}
        role="progressbar"
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={STAGES.length}
        aria-valuenow={index + 1}
        aria-valuetext={current}
      >
        {STAGES.map((stage, i) => (
          <span key={stage} className={styles.bar}>
            <span
              className={cx(styles.fill, i <= index && styles.done, i === index && styles.current)}
            />
          </span>
        ))}
      </div>
      <ol className={styles.names}>
        {STAGES.map((stage, i) => (
          <li key={stage} className={cx(i === index && styles.active)}>
            {stage}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The dotted track with a little walking character, from the venture preview. */
export function StageTrack({ index }: { index: number }) {
  const pct = (index / (STAGES.length - 1)) * 100;
  return (
    <div className={styles.track}>
      <div className={styles.line}>
        {STAGES.map((stage, i) => (
          <span
            key={stage}
            className={cx(styles.node, i <= index && styles.nodeDone)}
            style={{ left: `${(i / (STAGES.length - 1)) * 100}%` }}
          />
        ))}
        <Character
          hair="ponytail"
          prop="clipboard"
          className={styles.walker}
          style={{ left: `${pct}%` }}
        />
      </div>
      <ol className={styles.trackNames}>
        {STAGES.map((stage, i) => (
          <li key={stage} className={cx(i === index && styles.active)}>
            {stage}
          </li>
        ))}
      </ol>
    </div>
  );
}
