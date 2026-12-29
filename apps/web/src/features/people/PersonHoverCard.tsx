import { useQuery } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { useApi } from '~/app/providers/ApiProvider';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { Button, ButtonLink } from '~/components/ui/Button';
import { Chip, ChipList } from '~/components/ui/Chip';
import { LoadingRows } from '~/components/ui/Feedback';
import { useSessionUser } from '~/hooks/useSessionUser';
import { ApiError } from '~/lib/api-error';
import { bannerBackground } from '~/lib/banners';
import { CARD_WIDTH, PERSON_HOVER, placeCard, type CardPlace } from '~/lib/person-hover';
import { academicLine, parseHeadline } from '~/lib/profile-format';
import { queries } from '~/lib/queries';
import { useUi } from '~/stores/StoresProvider';
import { inTheirWords } from './api';
import styles from './PersonHoverCard.module.css';

/** Long enough that sweeping the mouse across a list opens nothing. */
const OPEN_AFTER = 400;
/** Long enough to move the mouse from the name onto the card. */
const CLOSE_AFTER = 250;
const SKILLS_SHOWN = 4;

interface Shown {
  userId: string;
  place: CardPlace;
}

/**
 * The profile card that appears when the mouse rests on someone's name or picture. One card for
 * the whole app: it watches for anything marked with `personHover(userId)`, so names inside
 * buttons and links keep working as they did. A mouse shortcut only: touch and the keyboard
 * reach the same profile by opening the person's page.
 */
export function PersonHoverCard() {
  // Going to another page starts afresh, without the card.
  const { key } = useLocation();
  return <HoverCard key={key} />;
}

function HoverCard() {
  const cardRef = useRef<HTMLDivElement>(null);
  const { shown, close } = useHoveredPerson(cardRef);
  if (!shown) return null;
  return createPortal(
    <Card key={shown.userId} {...shown} cardRef={cardRef} onClose={close} />,
    document.body,
  );
}

function useHoveredPerson(cardRef: RefObject<HTMLDivElement | null>) {
  const [shown, setShown] = useState<Shown | null>(null);
  /** The name the open card belongs to. */
  const owner = useRef<Element | null>(null);
  const close = useCallback(() => {
    owner.current = null;
    setShown(null);
  }, []);

  useEffect(() => {
    let under: Element | null = null;
    let opening: number | undefined;
    let closing: number | undefined;

    const open = (name: Element) => {
      const userId = name.getAttribute(PERSON_HOVER);
      if (!userId || !name.isConnected) return;
      window.clearTimeout(closing);
      closing = undefined;
      owner.current = name;
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      setShown({ userId, place: placeCard(name.getBoundingClientRect(), { width, height }) });
    };
    const moveTo = (target: EventTarget | null) => {
      const el = target instanceof Element ? target : null;
      const onCard = Boolean(el && cardRef.current?.contains(el));
      const name = onCard ? null : (el?.closest(`[${PERSON_HOVER}]`) ?? null);
      if (onCard || (name && name === owner.current)) {
        window.clearTimeout(closing);
        closing = undefined;
      } else if (owner.current && closing === undefined) {
        closing = window.setTimeout(() => {
          closing = undefined;
          close();
        }, CLOSE_AFTER);
      }
      // Still on the same name: after a click or a scroll it stays closed until you come back.
      if (name === under) return;
      under = name;
      window.clearTimeout(opening);
      if (name && name !== owner.current) opening = window.setTimeout(open, OPEN_AFTER, name);
    };
    const dismiss = () => {
      window.clearTimeout(opening);
      window.clearTimeout(closing);
      closing = undefined;
      close();
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') moveTo(e.target);
    };
    const onOut = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !e.relatedTarget) moveTo(null); // left the window
    };
    const outside = (e: Event) => {
      if (!(e.target instanceof Node && cardRef.current?.contains(e.target))) dismiss();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', outside, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', dismiss);
    return () => {
      window.clearTimeout(opening);
      window.clearTimeout(closing);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', outside, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', dismiss);
    };
  }, [cardRef, close]);

  return { shown, close };
}

function Card({
  userId,
  place,
  cardRef,
  onClose,
}: Shown & { cardRef: RefObject<HTMLDivElement | null>; onClose: () => void }) {
  const api = useApi();
  const me = useSessionUser();
  const openPerson = useUi((s) => s.openPerson);
  const person = useQuery(queries.person(api, userId));
  const p = person.data;
  const words = inTheirWords(p);
  const viewProfile = () => {
    onClose();
    openPerson(userId);
  };

  return (
    <div
      ref={cardRef}
      role="group"
      aria-label={p ? `${p.name}'s profile` : 'Profile'}
      className={styles.card}
      style={{ ...place, width: CARD_WIDTH }}
    >
      <div
        className={styles.banner}
        style={p ? { background: bannerBackground(p.banner) } : undefined}
        aria-hidden="true"
      />
      <div className={styles.top}>
        <span className={styles.avatar}>
          <PersonAvatar id={userId} size={68} />
        </span>
        {p && userId !== me.id && (
          <ButtonLink
            size="sm"
            icon={<MessageSquare size={14} />}
            to={`/app/messages?with=${encodeURIComponent(userId)}`}
            onClick={onClose}
          >
            Message
          </ButtonLink>
        )}
      </div>
      {person.isPending && <LoadingRows rows={2} height={36} label="Loading profile" />}
      {person.isError && (
        <p className={styles.muted}>
          {person.error instanceof ApiError && person.error.isNotFound
            ? 'This profile isn’t available.'
            : 'Couldn’t load this profile. Try again in a moment.'}
        </p>
      )}
      {p && (
        <>
          <div>
            <button type="button" className={styles.name} onClick={viewProfile}>
              {p.name}
            </button>
            <p className={styles.muted}>
              {academicLine(parseHeadline(p.headline), p.location) || 'On Begin'}
            </p>
          </div>
          {words.about && <p className={styles.about}>{words.about}</p>}
          {words.lookingFor.length > 0 && (
            <p className={styles.looking}>
              <span className={styles.muted}>Looking for</span> {words.lookingFor.join(', ')}
            </p>
          )}
          {p.skills.length > 0 && (
            <ChipList>
              {p.skills.slice(0, SKILLS_SHOWN).map((s) => (
                <Chip key={s.id} className={styles.skill}>
                  {s.name}
                </Chip>
              ))}
              {p.skills.length > SKILLS_SHOWN && (
                <Chip tone="outline">+{p.skills.length - SKILLS_SHOWN}</Chip>
              )}
            </ChipList>
          )}
          <Button variant="secondary" size="sm" block onClick={viewProfile}>
            View profile
          </Button>
        </>
      )}
    </div>
  );
}
