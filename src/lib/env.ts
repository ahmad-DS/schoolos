import { z } from "zod";

/**
 * Environment access. Values are validated lazily (on first use), so pages
 * that never touch Supabase can still be prerendered without a .env.local.
 *
 * NEXT_PUBLIC_* values must be referenced literally so Next.js can inline them.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

let cachedPublic: z.infer<typeof publicSchema> | undefined;

export function publicEnv() {
  cachedPublic ??= parse(publicSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  return cachedPublic;
}

export function serverEnv() {
  return parse(serverSchema, {
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

/** Demo mode is on unless explicitly disabled. */
export function demoConfig() {
  const enabled = process.env.DEMO_MODE !== "false";
  const password = process.env.DEMO_PASSWORD ?? "";
  return { enabled: enabled && password.length > 0, password };
}

function parse<T extends z.ZodType>(schema: T, values: unknown): z.infer<T> {
  const result = schema.safeParse(values);
  if (!result.success) {
    const keys = result.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(
      `Missing or invalid environment variables: ${keys}. Copy .env.example to .env.local.`,
    );
  }
  return result.data;
}
