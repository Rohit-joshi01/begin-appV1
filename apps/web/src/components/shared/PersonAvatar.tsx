import { lookFor, propForSkills } from '~/lib/character';
import { Character, CharacterAvatar } from '../illustrations/Character';

/** A person's stable character, as a round avatar head. */
export function PersonAvatar({
  id,
  name,
  size = 40,
  ring,
}: {
  id: string;
  name?: string;
  size?: number;
  ring?: 'ink' | 'coral';
}) {
  return <CharacterAvatar look={lookFor(id)} size={size} ring={ring} title={name} />;
}

/** A person's full character; the prop reflects their skills. */
export function PersonCharacter({
  id,
  skills = [],
  className,
  title,
}: {
  id: string;
  skills?: readonly string[];
  className?: string;
  title?: string;
}) {
  const look = lookFor(id);
  return (
    <Character
      {...look}
      prop={propForSkills(skills, look.prop)}
      className={className}
      title={title}
    />
  );
}
