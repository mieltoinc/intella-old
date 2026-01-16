import { pgTable, varchar, timestamp, jsonb, foreignKey } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { sessions } from "./sessions";

export const sandboxes = pgTable("sandboxes", {
  id: varchar("id", { length: 255 })
    .primaryKey()
    .default(sql`generate_prefix_obj_id('sbx')`),
  userId: varchar("user_id", { length: 255 }).notNull(),
  sessionId: varchar("session_id", { length: 255 }).notNull(),
  sandboxId: varchar("sandbox_id"),
  provider: varchar("provider", { length: 255 }), // e2b, daytona, vercel, cloudflare, etc.
  status: varchar("status", { length: 255 }).notNull(), // running, stopped, error, etc.
  templateId: varchar("template_id", { length: 255 }), // template id of the sandbox
  config: jsonb("config").default(sql`'{}'::jsonb`),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`),
  cost: jsonb("cost").default(sql`'{}'::jsonb`),
  connectionData: jsonb("connection_data").default(sql`'{}'::jsonb`),
  lastActivityAt: timestamp("last_activity_at"),
  terminatedAt: timestamp("terminated_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  sessionIdFk: foreignKey({
    columns: [table.sessionId],
    foreignColumns: [sessions.id],
    name: "sandboxes_session_id_fk",
  }),
}));
