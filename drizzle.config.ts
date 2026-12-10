import { defineConfig } from "drizzle-kit";

// drizzle-kit does not load Next's env files; read .env.local if present (Node ≥ 20.12).
try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: rely on variables already in the environment (CI, Vercel).
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Use the direct connection (port 5432) for migrations, not the transaction pooler.
    url: process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL ?? "",
  },
  // Supabase already defines anon/authenticated/service_role: reference them, never create them.
  entities: { roles: { provider: "supabase" } },
  strict: true,
  verbose: true,
});
