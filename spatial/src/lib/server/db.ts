import postgres from "postgres";

// One driver for every server surface. No DDL in app code: the schema is
// owned by the migration chain, and missing tables fail loudly as 503.
let client: ReturnType<typeof postgres> | null = null;

export function dbUrl(): string | null {
  return process.env.DATABASE_URL || null;
}

export function isDbConfigured(): boolean {
  return !!dbUrl();
}

export function getDb() {
  if (!dbUrl()) throw new Error("DB_NOT_CONFIGURED");
  if (!client) client = postgres(dbUrl()!, { max: 10 });
  return client;
}
