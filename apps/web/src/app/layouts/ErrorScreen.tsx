import { Gate } from '~/components/illustrations/Buildings';
import { GroundScene } from '~/components/illustrations/Scenes';
import { ButtonLink } from '~/components/ui/Button';
import { Logo } from '~/components/navigation/Logo';
import styles from './ErrorScreen.module.css';

const FALLBACK = {
  title: 'Something tripped on the way',
  body: 'An error stopped this page from loading. Try again in a moment.',
};

const COPY: Record<number, { title: string; body: string }> = {
  404: {
    title: 'This path leads off campus',
    body: "We couldn't find that page. It may have moved, or the link was mistyped.",
  },
  403: { title: 'This door is locked', body: "You don't have access to this page." },
  500: FALLBACK,
};

/** Not-found and error page in the empty-state style: a character outside the gate. */
export function ErrorScreen({ status }: { status: number }) {
  const copy = COPY[status] ?? FALLBACK;
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Logo />
      </header>
      <section className={styles.body}>
        <p className={styles.code}>{status}</p>
        <h1 className={styles.title}>{copy.title}</h1>
        <p className={styles.text}>{copy.body}</p>
        <div className={styles.actions}>
          <ButtonLink to="/" variant="primary">
            Back to Begin
          </ButtonLink>
          <ButtonLink to="/app" variant="secondary">
            Open the app
          </ButtonLink>
        </div>
        <div className={styles.art}>
          <GroundScene building={<Gate />} look={{ hair: 'bun', prop: 'sketchpad', mouth: 'o' }} />
        </div>
      </section>
    </main>
  );
}
