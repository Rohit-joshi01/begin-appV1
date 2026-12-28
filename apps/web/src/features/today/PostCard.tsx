import { Heart, Pin } from 'lucide-react';
import { Link } from 'react-router';
import { useOpenOnClick } from '~/components/cards/useOpenOnClick';
import { ButtonLink } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { PersonAvatar } from '~/components/shared/PersonAvatar';
import { firstName } from '~/lib/character';
import { shortDate, timeAgo } from '~/lib/dates';
import { STAGES } from '~/lib/venture-format';
import type { FeedPost } from '../ventures/public-ventures';
import card from '~/components/cards/ActivityCard.module.css';
import styles from './PostCard.module.css';

export interface PostCardProps {
  post: FeedPost;
  viewerId: string;
  related: boolean;
  saved: boolean;
  onRelate: () => void;
  onSave: () => void;
}

/** Opens (or starts) a chat with someone; a message request if you aren't connected. */
function messageHref(userId: string): string {
  return `/app/messages?with=${encodeURIComponent(userId)}`;
}

/** The public page of a venture, where anyone signed in can read it. */
export function exploreHref(ventureId: string): string {
  return `/app/ventures?tab=explore&v=${encodeURIComponent(ventureId)}`;
}

/**
 * A post from another team, laid out like a timeline post: who posted it, the venture, how
 * long ago, then the venture or open call itself.
 */
export function PostCard({ post, viewerId, related, saved, onRelate, onSave }: PostCardProps) {
  const { venture, openCall } = post;
  const lead = venture.leads[0];
  const contact = venture.leads.find((l) => l.userId !== viewerId);
  const href = exploreHref(venture.id);
  const open = useOpenOnClick(href);
  const stage = STAGES[venture.stageIndex] ?? 'Idea';
  const body = openCall
    ? openCall.details.description
    : venture.text.oneLine || venture.text.problem || venture.text.idea;
  const tags = openCall
    ? [
        ...openCall.details.skills,
        ...(openCall.details.hours ? [`${openCall.details.hours} h a week`] : []),
      ]
    : venture.text.topics;

  return (
    // Pointer shortcut only: the venture name link is the keyboard and screen reader route.
    <article
      className={styles.post}
      aria-label={`${venture.name}: ${openCall?.title ?? 'new venture'}`}
      onClick={open}
    >
      <PersonAvatar id={lead?.userId ?? venture.id} name={lead?.name} size={44} />
      <div className={styles.main}>
        <header className={styles.head}>
          <span className={styles.byline}>
            {lead &&
              (lead.userId === viewerId ? (
                <strong className={styles.author}>{lead.name}</strong>
              ) : (
                // Opens a chat with them: Direct messages if you're connected or teammates,
                // otherwise a message request.
                <Link
                  to={messageHref(lead.userId)}
                  className={styles.author}
                  aria-label={`Message ${lead.name}`}
                >
                  {lead.name}
                </Link>
              ))}
            <Link to={href} className={styles.venture}>
              {venture.name}
            </Link>
            <span aria-hidden="true" className={styles.dot}>
              ·
            </span>
            <time
              className={styles.time}
              dateTime={post.at}
              title={shortDate(post.at)}
              suppressHydrationWarning
            >
              {timeAgo(post.at)}
            </time>
          </span>
          <Chip tone={openCall ? 'coral' : 'surface'}>
            {openCall ? 'Needs help' : 'New venture'}
          </Chip>
        </header>
        <p className={styles.kind}>
          {openCall
            ? `Open call, ${stage.toLowerCase()} stage`
            : `Started a venture, ${stage.toLowerCase()} stage`}
        </p>
        <h3 className={card.headline}>{openCall ? openCall.title : venture.name}</h3>
        {body && <p className={styles.body}>{body}</p>}
        {tags.length > 0 && (
          <div className={card.tags}>
            {tags.map((t) => (
              <Chip key={t} tone="surface">
                {t}
              </Chip>
            ))}
          </div>
        )}
        <footer className={card.actions}>
          <button type="button" className={card.action} aria-pressed={related} onClick={onRelate}>
            <Heart aria-hidden="true" fill={related ? 'currentColor' : 'none'} />
            Relate
          </button>
          <button type="button" className={card.action} aria-pressed={saved} onClick={onSave}>
            <Pin aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
            {saved ? 'Saved' : 'Save'}
          </button>
          {contact && (
            <span className={card.primary}>
              <ButtonLink
                to={messageHref(contact.userId)}
                variant={openCall ? 'pop' : 'secondary'}
                size="sm"
              >
                Message {firstName(contact.name)}
              </ButtonLink>
            </span>
          )}
        </footer>
      </div>
    </article>
  );
}
