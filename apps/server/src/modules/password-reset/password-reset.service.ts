/**
 * A new password for people who forgot theirs: a code is emailed to the account's address and
 * typed back in together with the new password.
 *
 * Codes, limits and answers are the same for addresses without an account, only no email goes
 * out. So these endpoints don't tell anyone who has an account here.
 */
import { account, session, user, type Database } from '@begin/db';
import {
  RESET_CODE_LENGTH,
  type PasswordResetRequestView,
  type ResetPasswordInput,
} from '@begin/validators';
import { and, eq } from 'drizzle-orm';
import { codeEmail } from '../../lib/code-email';
import { hmacHex } from '../../lib/crypto';
import type { EmailSender } from '../../lib/email';
import { CODE_MINUTES, issueCode, redeemCode, type CodePurpose } from '../../lib/email-code';

/** Better Auth's name for logging in with an email and password. */
const PASSWORD_PROVIDER = 'credential';

/** Keyed by a digest: addresses of people without an account don't end up in the database. */
const purposeOf = async (secret: string, email: string): Promise<CodePurpose> => ({
  id: `password-reset:${await hmacHex(secret, email)}`,
  email,
});

export async function requestReset(
  db: Database,
  secret: string,
  send: EmailSender,
  email: string,
  now = Date.now(),
): Promise<PasswordResetRequestView> {
  const deliver = async (code: string) => {
    const [owner] = await db
      .select({ email: user.email })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);
    if (!owner) return;
    await send({
      to: owner.email,
      ...codeEmail({
        // The code stays out of the subject, which phones show while they are locked.
        subject: 'Reset your Begin password',
        title: 'Reset your password',
        intro: `Enter this code on Begin and choose a new password. It works for ${CODE_MINUTES} minutes.`,
        code,
        ignore:
          "If you didn't ask for this, you can ignore this email: your password stays the same. Never share the code with anyone.",
      }),
    });
  };
  const purpose = await purposeOf(secret, email);
  const { resendIn } = await issueCode(db, secret, purpose, RESET_CODE_LENGTH, deliver, now);
  return { resendIn };
}

/** Sets the password, or throws a validation error that says what is wrong with the code. */
export async function resetPassword(
  db: Database,
  secret: string,
  hash: (password: string) => Promise<string>,
  { email, code, password }: ResetPasswordInput,
  now = Date.now(),
): Promise<void> {
  // Slow on purpose, so it happens before the transaction and doesn't hold up other writes.
  const passwordHash = await hash(password);
  const purpose = await purposeOf(secret, email);
  await redeemCode(
    db,
    secret,
    purpose,
    code,
    async (tx) => {
      // The code came from this address's inbox, so the address is confirmed too.
      const [owner] = await tx
        .update(user)
        .set({ emailVerified: true })
        .where(eq(user.email, email))
        .returning({ id: user.id });
      if (!owner) return;
      const updated = await tx
        .update(account)
        .set({ password: passwordHash })
        .where(and(eq(account.userId, owner.id), eq(account.providerId, PASSWORD_PROVIDER)))
        .returning({ id: account.id });
      if (updated.length === 0) {
        // They joined with Google or GitHub: from now on the password works as well.
        await tx.insert(account).values({
          id: crypto.randomUUID(),
          accountId: owner.id,
          providerId: PASSWORD_PROVIDER,
          userId: owner.id,
          password: passwordHash,
        });
      }
      // Whoever else was in the account is out.
      await tx.delete(session).where(eq(session.userId, owner.id));
    },
    now,
  );
}
