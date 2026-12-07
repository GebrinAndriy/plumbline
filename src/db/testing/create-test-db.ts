import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Database } from "../database";
import * as schema from "../schema";

let template: Promise<PGlite> | undefined;

// Migrated once per test file; every test gets a clone, which is far cheaper than initdb plus every migration.
function migratedTemplate(): Promise<PGlite> {
  template ??= (async () => {
    const client = new PGlite();
    await migrate(drizzle(client, { schema }), { migrationsFolder: "drizzle" });
    return client;
  })();
  return template;
}

// Real Postgres compiled to WASM: tests run the actual migrations without Docker or secrets.
export async function createTestDb(): Promise<{ db: Database; close: () => Promise<void> }> {
  const client = (await (await migratedTemplate()).clone()) as PGlite;
  return { db: drizzle(client, { schema }), close: () => client.close() };
}
