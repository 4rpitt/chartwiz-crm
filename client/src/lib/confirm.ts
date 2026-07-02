/**
 * Asks the user to confirm a destructive action TWICE before proceeding.
 * Returns true only if both prompts are accepted.
 */
export function confirmTwice(
  first: string,
  second = "Are you absolutely sure? This action cannot be undone."
): boolean {
  if (!window.confirm(first)) return false;
  return window.confirm(second);
}
