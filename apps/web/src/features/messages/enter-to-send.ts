import type { KeyboardEvent } from 'react';

/**
 * Enter sends the message; Shift+Enter is a new line. Enter that only confirms a word in an
 * input method (Hindi, Japanese, …) is left alone.
 */
export function isSendKey(e: KeyboardEvent<HTMLTextAreaElement>): boolean {
  return e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing;
}
