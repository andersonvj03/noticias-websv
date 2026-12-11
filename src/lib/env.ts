import { z } from "zod";
import { ConfigError } from "./errors";

/** Variables only available on the server. Never import this from a client component. */
const serverSchema = z.object({
  DATABASE_URL: z.url(),
  DATABASE_URL_DIRECT: z.url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  CRON_SECRET: z.string().min(32, "CRON_SECRET debe tener al menos 32 caracteres"),
  AI_GEOLOCATION_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  ANTHROPIC_API_KEY: z.string().optional(),
});

/** Variables exposed to the browser (NEXT_PUBLIC_*). Protected by RLS, not secret. */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

export type ServerEnv = z.infer<typeof serverSchema>;
export type PublicEnv = z.infer<typeof publicSchema>;

function parse<T extends z.ZodType>(schema: T, source: Record<string, string | undefined>) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new ConfigError(`Variables de entorno inválidas — ${fields}. Revisa .env.example.`);
  }
  return result.data as z.infer<T>;
}

/** Validated server env. Read lazily so the build never needs secrets. */
export function getServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const env = parse(serverSchema, source);
  if (env.AI_GEOLOCATION_ENABLED && !env.ANTHROPIC_API_KEY) {
    throw new ConfigError("AI_GEOLOCATION_ENABLED=true requiere ANTHROPIC_API_KEY.");
  }
  return env;
}

/**
 * Validated public env. NEXT_PUBLIC_* values are inlined at build time, so they
 * must be referenced literally (not via a dynamic process.env lookup).
 */
export function getPublicEnv(): PublicEnv {
  return parse(publicSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

/** Like `getPublicEnv`, but `null` when unset (e.g. CI builds): live updates then fall back to polling. */
export function tryGetPublicEnv(): PublicEnv | null {
  try {
    return getPublicEnv();
  } catch {
    return null;
  }
}
