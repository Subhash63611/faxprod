/**
 * Simple hardcoded auth for now. Replace with env vars or a real auth provider later.
 */
export const AUTH_COOKIE_NAME = 'fax_auth';

export const HARDCODED_CREDENTIALS = {
  username: 'admin',
  password: 'admin',
} as const;

export function validateCredentials(username: string, password: string): boolean {
  return (
    username === HARDCODED_CREDENTIALS.username &&
    password === HARDCODED_CREDENTIALS.password
  );
}
