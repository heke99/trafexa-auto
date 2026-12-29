/** GoTrue prefixes a SHA-224 recovery hash with pkce_ for SSR requests.
 * Preserve it for verifyOtp. Also support plain SHA-224 and legacy SHA-256.
 * Syntax only: Auth verifies actual ownership, expiry and single use on POST. */
export function validPasswordRecoveryToken(value: unknown): value is string {
  return typeof value === 'string' && /^(?:(?:pkce_)?[a-f0-9]{56}|[a-f0-9]{64})$/.test(value);
}
export const PASSWORD_RECOVERY_COOKIE = 'trafexa-password-recovery';
export const PASSWORD_RECOVERY_COOKIE_PATH = '/reset-password';
