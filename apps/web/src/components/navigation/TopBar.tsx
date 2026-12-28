import { Search } from 'lucide-react';
import { Form, Link, useSearchParams } from 'react-router';
import { useSuggestions } from '~/features/search/useSuggestions';
import { PersonAvatar } from '../shared/PersonAvatar';
import { SuggestInput } from '../ui/SuggestInput';
import { useUi } from '~/stores/StoresProvider';
import styles from './TopBar.module.css';

/** "begin" wordmark, the central search, and the user's name and avatar (→ My page). */
export function TopBar({ user }: { user: { id: string; name: string } }) {
  const [params] = useSearchParams();
  const mobileOpen = useUi((s) => s.mobileSearchOpen);
  const setMobileOpen = useUi((s) => s.setMobileSearchOpen);
  const { start, suggest } = useSuggestions('everything');
  return (
    <header className={styles.bar}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Link to="/app" className={styles.logo}>
        begin
      </Link>
      <Form
        method="get"
        action="/app/search"
        role="search"
        className={styles.search}
        data-open={mobileOpen || undefined}
      >
        <Search aria-hidden="true" className={styles.searchIcon} />
        <label htmlFor="global-search" className="visually-hidden">
          Search people, ventures and asks
        </label>
        <SuggestInput
          id="global-search"
          name="q"
          suggest={suggest}
          onFocus={start}
          wrapClassName={styles.field}
          defaultValue={params.get('q') ?? ''}
          placeholder="Search people, ventures and asks"
          className={styles.input}
          maxLength={100}
          onBlur={() => {
            setMobileOpen(false);
          }}
        />
      </Form>
      <button
        type="button"
        className={styles.searchButton}
        aria-label="Search"
        onClick={() => {
          setMobileOpen(true);
          window.setTimeout(() => document.getElementById('global-search')?.focus(), 0);
        }}
      >
        <Search aria-hidden="true" />
      </button>
      <Link to="/app/me" className={styles.me}>
        <span className={styles.name}>{user.name}</span>
        <PersonAvatar id={user.id} size={34} />
      </Link>
    </header>
  );
}
