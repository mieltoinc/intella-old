import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "@/db/schema";

type Schema = typeof schema;

export type DrizzleDatabase = NodePgDatabase<Schema> & {
    $client: Pool;
}

declare global {
    var db: DrizzleDatabase;
}

export function getDatabaseClient() {
    const connectionString = process.env.DATABASE_URL 
    if (!connectionString) {
        throw new Error('Missing DATABASE_URL or POOLER environment variable');
    }
    const pool = new Pool({
        connectionString: connectionString,
    });
    const db = drizzle(pool, {
        schema: {
            ...schema
        },
        // logger: true
    });
    global.db = db as DrizzleDatabase;
    return db;
}

export const db: DrizzleDatabase = global.db || getDatabaseClient();