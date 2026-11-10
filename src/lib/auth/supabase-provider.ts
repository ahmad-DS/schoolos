import "server-only";

import type { ServerSupabase } from "@/lib/supabase/server";

import type { AuthProvider, SignInResult, VerifiedUser } from "./provider";

export class SupabaseAuthProvider implements AuthProvider {
  constructor(private readonly supabase: ServerSupabase) {}

  async signInWithPassword(email: string, password: string): Promise<SignInResult> {
    const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      // Never reveal whether the email exists.
      return { ok: false, error: "Incorrect email or password." };
    }
    return { ok: true, userId: data.user.id };
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
  }

  async getVerifiedUser(): Promise<VerifiedUser | null> {
    // getClaims() verifies the JWT signature (locally with asymmetric keys,
    // or via the Auth server otherwise). Never trust getSession() on the server.
    const { data, error } = await this.supabase.auth.getClaims();
    const claims = data?.claims;
    if (error || !claims?.sub) return null;
    return {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : null,
      appMetadata: (claims.app_metadata as Record<string, unknown> | undefined) ?? {},
    };
  }
}
