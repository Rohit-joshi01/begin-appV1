/**
 * A double click, or a retry after a lost answer, sends the same "create" twice. Within this
 * time a second one from the same place with the same name counts as that, not as a new wish.
 */
export const DUPLICATE_WINDOW_MS = 60_000;

export const duplicateSince = (now = Date.now()) => new Date(now - DUPLICATE_WINDOW_MS);
