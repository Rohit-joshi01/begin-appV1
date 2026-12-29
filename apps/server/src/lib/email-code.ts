/**
 * Codes that are emailed to someone and typed back in, to prove that the address is theirs.
 *
 * A few digits are only safe with limits, which live beside the code in one `verification` row.
 * Every read-and-change runs in a write transaction; those run one after the other, so sending
 * many requests at once can't get around a limit.
 */
import { verification, type Database, type Executor } from '@begin/db';
import { eq } from 'drizzle-orm';
import { generateDigits, hmacHex } from './crypto';
import { validationError } from './errors';

export const CODE_MINUTES = 10;
export const RESEND_SECONDS = 60;
/** Codes per hour. Also stops anyone from flooding someone else's inbox. */
export const MAX_SENDS = 5;
/** Wrong tries per code. */
export const MAX_TRIES = 5;

const MINUTE = 60_000;

/** What a code is for. */
export interface CodePurpose {
  /** Id of the `verification` row: one per purpose and person. */
  id: string;
  /** Where the code goes. It stops working when the address changes. */
  email: string;
}

interface CodeState {
  /** Keyed digest of the code: the database alone doesn't reveal it. */
  digest: string;
  tries: number;
  sentAt: number;
  validUntil: number;
  /** Codes sent in the hour that ends at `hourEnds`. */
  sends: number;
  hourEnds: number;
}

const digestOf = (secret: string, { id, email }: CodePurpose, code: string) =>
  hmacHex(secret, `${id}:${email}:${code}`);

async function readState(db: Executor, { id }: CodePurpose): Promise<CodeState | null> {
  const [row] = await db
    .select({ value: verification.value })
    .from(verification)
    .where(eq(verification.id, id))
    .limit(1);
  return row ? (JSON.parse(row.value) as CodeState) : null;
}

async function writeState(db: Executor, { id }: CodePurpose, state: CodeState): Promise<void> {
  const value = JSON.stringify(state);
  // Better Auth clears out verification rows after this time.
  const expiresAt = new Date(Math.max(state.validUntil, state.hourEnds));
  await db
    .insert(verification)
    .values({ id, identifier: id, value, expiresAt })
    .onConflictDoUpdate({ target: verification.id, set: { value, expiresAt } });
}

/**
 * Makes a new code and hands it to `deliver`, unless one went out moments ago or too many did.
 * Only the newest code works. When `deliver` throws, the send doesn't count.
 */
export async function issueCode(
  db: Database,
  secret: string,
  purpose: CodePurpose,
  length: number,
  deliver: (code: string) => Promise<void>,
  now = Date.now(),
): Promise<{ sent: boolean; resendIn: number }> {
  const code = generateDigits(length);
  const digest = await digestOf(secret, purpose, code);

  const wait = await db.transaction(async (tx) => {
    const last = await readState(tx, purpose);
    const sameHour = last !== null && last.hourEnds > now ? last : null;
    const nextAt = Math.max(
      last ? last.sentAt + RESEND_SECONDS * 1000 : 0,
      sameHour && sameHour.sends >= MAX_SENDS ? sameHour.hourEnds : 0,
    );
    if (nextAt > now) return nextAt - now;
    await writeState(tx, purpose, {
      digest,
      tries: 0,
      sentAt: now,
      validUntil: now + CODE_MINUTES * MINUTE,
      sends: (sameHour?.sends ?? 0) + 1,
      hourEnds: sameHour?.hourEnds ?? now + 60 * MINUTE,
    });
    return 0;
  });
  if (wait > 0) return { sent: false, resendIn: Math.ceil(wait / 1000) };

  try {
    await deliver(code);
  } catch (error) {
    // Nothing arrived, so nothing to wait for: let them try again straight away.
    await db.transaction(async (tx) => {
      const state = await readState(tx, purpose);
      if (state?.digest === digest) {
        await writeState(tx, purpose, { ...state, sentAt: 0, sends: state.sends - 1 });
      }
    });
    throw error;
  }
  return { sent: true, resendIn: RESEND_SECONDS };
}

/**
 * Uses up the right code and makes the change it allows, both or neither. For any other code it
 * throws a validation error that says what to do.
 */
export async function redeemCode(
  db: Database,
  secret: string,
  purpose: CodePurpose,
  code: string,
  change: (tx: Executor) => Promise<void>,
  now = Date.now(),
): Promise<void> {
  const digest = await digestOf(secret, purpose, code);
  // The problem is returned, not thrown: throwing would roll back the counted try.
  const problem = await db.transaction(async (tx) => {
    const state = await readState(tx, purpose);
    if (!state || state.validUntil <= now) return 'That code has expired. Send a new one.';
    if (state.tries >= MAX_TRIES) return 'Too many wrong codes. Send a new one.';
    if (state.digest !== digest) {
      const tries = state.tries + 1;
      await writeState(tx, purpose, { ...state, tries });
      const left = MAX_TRIES - tries;
      if (left === 0) return 'Too many wrong codes. Send a new one.';
      return `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.`;
    }
    await change(tx);
    await tx.delete(verification).where(eq(verification.id, purpose.id));
    return null;
  });
  if (problem) throw validationError(problem, [{ path: 'code', message: problem }]);
}
