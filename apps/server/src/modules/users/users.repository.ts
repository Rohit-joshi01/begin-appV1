import { user, type Database } from '@begin/db';
import type { UpdateUserInput } from '@begin/validators';
import { eq } from 'drizzle-orm';
import type { PublicUser, UserRow } from './users.types';

export async function findUserById(db: Database, id: string): Promise<UserRow | undefined> {
  const [row] = await db.select().from(user).where(eq(user.id, id)).limit(1);
  return row;
}

export async function findPublicUserById(
  db: Database,
  id: string,
): Promise<PublicUser | undefined> {
  const [row] = await db
    .select({ id: user.id, name: user.name, image: user.image, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);
  return row;
}

export async function updateUser(
  db: Database,
  id: string,
  input: UpdateUserInput,
): Promise<UserRow | undefined> {
  const [row] = await db.update(user).set(input).where(eq(user.id, id)).returning();
  return row;
}
