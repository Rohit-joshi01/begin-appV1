import { MissingApiError } from '~/lib/api-error';

/**
 * Person-to-person intro notes ("Say hello") need an endpoint such as
 * `POST /api/v1/intro-requests` that the Begin API does not have yet. This is the single
 * place to wire it once it exists. Until then it rejects, and the UI says the note was not sent.
 */
export function sendIntroNote(_userId: string, _note: string): Promise<never> {
  return Promise.reject(new MissingApiError('Sending intro notes'));
}
