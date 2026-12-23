import { createBeginAuthClient, type BeginAuthClient } from '@begin/auth/client';

let client: BeginAuthClient | undefined;

/** Better Auth browser client, talking to `/api/auth` on this origin through the proxy. */
export function getAuthClient(): BeginAuthClient {
  client ??= createBeginAuthClient(window.location.origin);
  return client;
}

/** Turns Better Auth error payloads into the sentences shown under the form. */
export function describeAuthError(error: {
  code?: string | undefined;
  message?: string | undefined;
  status?: number;
}): string {
  switch (error.code) {
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'An account with this email already exists. Please log in.';
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'That email and password do not match.';
    case 'PASSWORD_TOO_SHORT':
      return 'Use at least 8 characters for your password.';
    case 'PASSWORD_TOO_LONG':
      return 'Use at most 128 characters for your password.';
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.';
    case 'PROVIDER_NOT_FOUND':
      return 'This sign-in option is not set up on this server yet.';
    default:
      if (error.status === 429) return 'Too many tries. Wait a minute and try again.';
      return error.message ?? 'Something went wrong. Try again.';
  }
}
