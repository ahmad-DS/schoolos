/**
 * Authentication port. App code depends on this interface, not on a vendor SDK,
 * so OTP / SSO / another identity provider can be added later. See ADR-0005.
 */
export type SignInResult = { ok: true; userId: string } | { ok: false; error: string };

export interface AuthProvider {
  signInWithPassword(email: string, password: string): Promise<SignInResult>;
  signOut(): Promise<void>;
  /** The verified user id from the current request's credentials, or null. */
  getVerifiedUser(): Promise<VerifiedUser | null>;
}

export type VerifiedUser = {
  id: string;
  email: string | null;
  /** Server-controlled metadata (cannot be edited by the user). */
  appMetadata: Record<string, unknown>;
};
