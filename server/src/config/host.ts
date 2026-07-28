/**
 * Host helpers, kept separate from env.ts so tests can import them without triggering
 * env.ts's boot-time side effects (loading .env and generating a signing key).
 */

/** True when this address is reachable only from the machine itself. */
export function isLoopbackHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  return h === "127.0.0.1" || h === "localhost" || h === "::1" || h === "[::1]";
}

/**
 * Whether no-login mode may be honoured.
 *
 * AUTH_DISABLED removes the login screen and treats every caller as the admin, which is
 * only safe when nothing but this PC can reach the port. On a LAN-reachable bind it would
 * hand admin rights to anyone who knows the address, so it must be refused.
 */
export function mayDisableAuth(requested: boolean, host: string): boolean {
  return requested && isLoopbackHost(host);
}
