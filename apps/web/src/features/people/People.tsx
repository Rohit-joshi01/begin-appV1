import { useQueries, useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useApi } from '~/app/providers/ApiProvider';
import { Canteen, Hostel, Lab, Library } from '~/components/illustrations/Buildings';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { Button } from '~/components/ui/Button';
import { EmptyState, LoadingRows, Notice, QueryError } from '~/components/ui/Feedback';
import { Segmented } from '~/components/ui/Segmented';
import { useSessionUser } from '~/hooks/useSessionUser';
import { cx } from '~/lib/cx';
import { parseBio } from '~/lib/profile-format';
import { queries } from '~/lib/queries';
import { BUILDINGS, HOUR_OPTIONS, NEEDS, type BuildingKey, type NeedKey } from '~/stores/people';
import { useLocal, usePeopleState, useUi } from '~/stores/StoresProvider';
import { helloNote, rankPeople, type Match, type Person } from './api';
import { BUILDING_INFO, groupByBuilding } from './campus';
import { PersonCard } from './PersonCard';
import styles from './People.module.css';

const DRAWINGS: Record<BuildingKey, typeof Hostel> = {
  hostel: Hostel,
  library: Library,
  canteen: Canteen,
  lab: Lab,
};

function PillSelect<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const current = options.find((o) => o.value === value)?.label ?? String(value);
  return (
    <span className={styles.pill}>
      <span aria-hidden="true">{current}</span>
      <ChevronDown size={18} aria-hidden="true" />
      <select
        aria-label={label}
        value={String(value)}
        onChange={(e) => {
          const next = options.find((o) => String(o.value) === e.target.value);
          if (next) onChange(next.value);
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

export function People() {
  const api = useApi();
  const me = useSessionUser();
  const profile = useQuery(queries.myProfile(api));
  const people = useQuery(queries.people(api));
  const ventures = useQuery(queries.ventures(api));
  const { need, forVenture, hours, view, building } = usePeopleState((s) => s);
  const setNeed = usePeopleState((s) => s.setNeed);
  const setForVenture = usePeopleState((s) => s.setForVenture);
  const setHours = usePeopleState((s) => s.setHours);
  const setView = usePeopleState((s) => s.setView);
  const setBuilding = usePeopleState((s) => s.setBuilding);
  const openPerson = useUi((s) => s.openPerson);
  const openSayHello = useUi((s) => s.openSayHello);
  const toast = useUi((s) => s.toast);
  const saved = useLocal((s) => s.saved);
  const toggleSaved = useLocal((s) => s.toggleSaved);

  const college = profile.data?.location ?? null;
  const ventureOptions = [
    { value: 'idea', label: 'my idea' },
    ...(ventures.data ?? []).map((v) => ({ value: v.id, label: v.name })),
  ];
  const ventureName = (ventures.data ?? []).find((v) => v.id === forVenture)?.name ?? null;
  const matches = rankPeople(people.data?.items ?? [], { need, hours, selfId: me.id, college });
  const five = matches.slice(0, 5);
  // The list endpoint has no bio, so the five cards read each person's page for their one-liner.
  const fiveProfiles = useQueries({
    queries: five.map((m) => queries.person(api, m.person.userId)),
  });
  const rest = matches.slice(5);
  const openNow = rest.filter((m) => m.person.head.availability === 'Open to join');
  const more = rest.filter((m) => m.person.head.availability !== 'Open to join');

  function hello(p: Person) {
    openSayHello({
      userId: p.userId,
      name: p.name,
      note: helloNote(p.name, need, hours, ventureName),
    });
  }

  function save(p: Person) {
    const on = toggleSaved(`person:${p.userId}`);
    toast(on ? `${p.name} saved on this device.` : `${p.name} removed from saved.`, 'info');
  }

  function chipRow(title: string, list: Match[]) {
    if (list.length === 0) return null;
    return (
      <section className={styles.rowSection} aria-labelledby={`row-${title}`}>
        <h2 id={`row-${title}`} className={styles.rowTitle}>
          {title}
        </h2>
        <ul className={styles.chipRow}>
          {list.map(({ person }) => (
            <li key={person.userId}>
              <button
                type="button"
                className={styles.personChip}
                onClick={() => {
                  openPerson(person.userId);
                }}
              >
                <PersonAvatar id={person.userId} size={32} />
                <span>
                  <strong>{person.name}</strong>
                  <span className={styles.chipMeta}>
                    {person.skills.slice(0, 2).join(', ') || 'On Begin'}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const groups = groupByBuilding(matches.map((m) => m.person));
  const here = groups[building];

  return (
    <div className={styles.page}>
      <section className={styles.table} aria-labelledby="table-title">
        <div className={styles.tableMain}>
          <h1 id="table-title" className={styles.tableTitle}>
            Today&apos;s table
          </h1>
          <p className={styles.sentence}>
            I need{' '}
            <PillSelect<NeedKey>
              label="Who you need"
              value={need}
              onChange={setNeed}
              options={NEEDS.map((n) => ({ value: n.key, label: n.label }))}
            />{' '}
            for{' '}
            <PillSelect<string>
              label="What it is for"
              value={forVenture}
              onChange={setForVenture}
              options={ventureOptions}
            />
            , about{' '}
            <PillSelect<number>
              label="Hours a week"
              value={hours}
              onChange={setHours}
              options={HOUR_OPTIONS.map((h) => ({ value: h, label: `${h} h a week` }))}
            />
            .
          </p>
        </div>
        <div className={styles.tableSide}>
          <Segmented
            label="People view"
            hideLabel
            size="sm"
            value={view}
            onChange={setView}
            options={[
              { value: 'five', label: 'Five for today' },
              { value: 'map', label: 'Campus map' },
            ]}
          />
          <p className={styles.showing}>
            Showing <strong>{college ?? 'your campus'}</strong>, then nearby
          </p>
        </div>
      </section>

      {people.isPending ? (
        <LoadingRows rows={3} height={120} label="Finding people" />
      ) : people.isError ? (
        <QueryError error={people.error} onRetry={() => void people.refetch()} />
      ) : matches.length === 0 ? (
        <EmptyState
          title="Nobody else is here yet"
          body="When more students on your campus make their page, they will show up at this table."
        />
      ) : view === 'five' ? (
        <>
          <section aria-labelledby="five-title">
            <div className={styles.sectionHead}>
              <h2 id="five-title" className={styles.sectionTitle}>
                Today&apos;s five
              </h2>
              <p className={cx(styles.muted, styles.headNote)}>
                Picked for this need from the people on your campus.
              </p>
            </div>
            <div className={styles.five}>
              {five.map((m, i) => (
                <PersonCard
                  key={m.person.userId}
                  match={m}
                  oneLiner={parseBio(fiveProfiles[i]?.data?.bio).about.split('\n')[0] || null}
                  saved={Boolean(saved[`person:${m.person.userId}`])}
                  onOpen={() => {
                    openPerson(m.person.userId);
                  }}
                  onHello={() => {
                    hello(m.person);
                  }}
                  onSave={() => {
                    save(m.person);
                  }}
                />
              ))}
            </div>
          </section>
          {chipRow('Open to join right now', openNow)}
          {chipRow('More people on your campus', more)}
        </>
      ) : (
        <section className={styles.map} aria-labelledby="map-title">
          <h2 id="map-title" className="visually-hidden">
            Campus map
          </h2>
          <div className={styles.mapCard}>
            <div className={styles.buildings} role="radiogroup" aria-label="Buildings">
              <span className={styles.pathH} aria-hidden="true" />
              <span className={styles.pathV} aria-hidden="true" />
              {BUILDINGS.map((key) => {
                const Drawing = DRAWINGS[key];
                const list = groups[key];
                const selected = key === building;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={cx(
                      styles.building,
                      styles[key],
                      selected && styles.buildingSelected,
                    )}
                    onClick={() => {
                      setBuilding(key);
                    }}
                  >
                    <span className={styles.pins} aria-hidden="true">
                      {list.slice(0, 3).map((p) => (
                        <span key={p.userId} className={styles.pin}>
                          <PersonAvatar id={p.userId} size={40} ring={selected ? 'coral' : 'ink'} />
                        </span>
                      ))}
                    </span>
                    <span className={styles.tile}>
                      <Drawing className={styles.drawing} />
                      <span className={styles.count}>{list.length}</span>
                    </span>
                    <span className={styles.buildingName}>{BUILDING_INFO[key].label}</span>
                  </button>
                );
              })}
            </div>
            <p className={styles.caption}>
              People are pinned by what they do: makers at the lab, researchers and writers in the
              library, designers and filmmakers at the canteen. It shows their skills, not where
              they are right now.
            </p>
          </div>
          <aside className={styles.side} aria-live="polite">
            <h3 className={styles.sideTitle}>{BUILDING_INFO[building].label}</h3>
            <p className={styles.muted}>
              {here.length === 1 ? '1 person here' : `${here.length} people here`} ·{' '}
              {BUILDING_INFO[building].who}
            </p>
            {here.length === 0 ? (
              <Notice tone="info">
                Nobody with these skills yet. Tap another building to see who is there.
              </Notice>
            ) : (
              <ul className={styles.sideList}>
                {here.map((p) => (
                  <li key={p.userId} className={styles.sideRow}>
                    <button
                      type="button"
                      className={styles.sidePerson}
                      onClick={() => {
                        openPerson(p.userId);
                      }}
                    >
                      <PersonAvatar id={p.userId} size={36} />
                      <span>
                        <strong>{p.name}</strong>
                        <span className={styles.chipMeta}>
                          {p.skills.slice(0, 3).join(', ') || 'On Begin'}
                        </span>
                      </span>
                    </button>
                    <Button
                      size="sm"
                      onClick={() => {
                        hello(p);
                      }}
                    >
                      Say hello
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className={styles.muted}>Tap another building to see who is there.</p>
          </aside>
        </section>
      )}
    </div>
  );
}
