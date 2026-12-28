/**
 * Confirms that an account's email address belongs to the person using it: a six-digit code is
 * emailed to it and typed back in. Codes only ever go to the signed-in account's own address.
 *
 * Six digits are only safe with limits, which live beside the code in one `verification` row
 * per account. Every read-and-change runs in a write transaction; those run one after the
 * other, so sending many requests at once can't get around a limit.
 */
import { user as userTable, verification, type Database } from '@begin/db';
import { EMAIL_CODE_LENGTH, type EmailCodeRequestView } from '@begin/validators';
import { and, eq } from 'drizzle-orm';
import { generateDigits, hmacHex } from '../../lib/crypto';
import type { EmailSender } from '../../lib/email';
import { validationError } from '../../lib/errors';
import { codeEmail } from './code-email';

export const CODE_MINUTES = 10;
export const RESEND_SECONDS = 60;
/** Codes per hour. Also stops an account made with someone else's address from flooding it. */
export const MAX_SENDS = 5;
/** Wrong tries per code. */
export const MAX_TRIES = 5;

const MINUTE = 60_000;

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

interface Account {
  id: string;
  email: string;
}

const rowId = (account: Account) => `email-code:${account.id}`;

const digestOf = (secret: string, account: Account, code: string) =>
  hmacHex(secret, `${rowId(account)}:${account.email}:${code}`);

type Executor = Pick<Database, 'select' | 'insert'>;

async function readState(db: Executor, account: Account): Promise<CodeState | null> {
  const [row] = await db
    .select({ value: verification.value })
    .from(verification)
    .where(eq(verification.id, rowId(account)))
    .limit(1);
  return row ? (JSON.parse(row.value) as CodeState) : null;
}

async function writeState(db: Executor, account: Account, state: CodeState): Promise<void> {
  const id = rowId(account);
  const value = JSON.stringify(state);
  // Better Auth clears out verification rows after this time.
  const expiresAt = new Date(Math.max(state.validUntil, state.hourEnds));
  await db
    .insert(verification)
    .values({ id, identifier: id, value, expiresAt })
    .onConflictDoUpdate({ target: verification.id, set: { value, expiresAt } });
}

export async function sendCode(
  db: Database,
  secret: string,
  send: EmailSender,
  account: Account,
  now = Date.now(),
): Promise<EmailCodeRequestView> {
  const code = generateDigits(EMAIL_CODE_LENGTH);
  const digest = await digestOf(secret, account, code);

  const wait = await db.transaction(async (tx) => {
    const last = await readState(tx, account);
    const sameHour = last !== null && last.hourEnds > now ? last : null;
    const nextAt = Math.max(
      last ? last.sentAt + RESEND_SECONDS * 1000 : 0,
      sameHour && sameHour.sends >= MAX_SENDS ? sameHour.hourEnds : 0,
    );
    if (nextAt > now) return nextAt - now;
    await writeState(tx, account, {
      digest,
      tries: 0,
      sentAt: now,
      validUntil: now + CODE_MINUTES * MINUTE,
      sends: (sameHour?.sends ?? 0) + 1,
      hourEnds: sameHour?.hourEnds ?? now + 60 * MINUTE,
    });
    return 0;
  });
  if (wait > 0) return { email: account.email, sent: false, resendIn: Math.ceil(wait / 1000) };

  try {
    await send({ to: account.email, ...codeEmail(code, CODE_MINUTES) });
  } catch (error) {
    // Nothing arrived, so nothing to wait for: let them try again straight away.
    await db.transaction(async (tx) => {
      const state = await readState(tx, account);
      if (state?.digest === digest) {
        await writeState(tx, account, { ...state, sentAt: 0, sends: state.sends - 1 });
      }
    });
    throw error;
  }
  return { email: account.email, sent: true, resendIn: RESEND_SECONDS };
}

/** Marks the address confirmed, or throws a validation error that says what to do. */
export async function confirmCode(
  db: Database,
  secret: string,
  account: Account,
  code: string,
  now = Date.now(),
): Promise<void> {
  const digest = await digestOf(secret, account, code);
  // The problem is returned, not thrown: throwing would roll back the counted try.
  const problem = await db.transaction(async (tx) => {
    const state = await readState(tx, account);
    if (!state || state.validUntil <= now) return 'That code has expired. Send a new one.';
    if (state.tries >= MAX_TRIES) return 'Too many wrong codes. Send a new one.';
    if (state.digest !== digest) {
      const tries = state.tries + 1;
      await writeState(tx, account, { ...state, tries });
      const left = MAX_TRIES - tries;
      if (left === 0) return 'Too many wrong codes. Send a new one.';
      return `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.`;
    }
    await tx
      .update(userTable)
      .set({ emailVerified: true })
      .where(and(eq(userTable.id, account.id), eq(userTable.email, account.email)));
    await tx.delete(verification).where(eq(verification.id, rowId(account)));
    return null;
  });
  if (problem) throw validationError(problem, [{ path: 'code', message: problem }]);
}
