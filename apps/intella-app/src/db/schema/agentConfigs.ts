import { pgTable, varchar, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const agentConfigs = pgTable("agent_configs", {
  id: varchar("id", { length: 255 })
    .primaryKey()
    .default(sql`generate_prefix_obj_id('agc')`),
  userId: varchar("user_id", { length: 255 }).notNull(),
  agentId: varchar("agent_id", { length: 255 }).notNull(),
  modelId: varchar("model_id", { length: 255 }),
  provider: varchar("provider", { length: 255 }), // openai, anthropic, claude, codex, etc.
  isDefault: boolean("is_default").default(false),
  config: jsonb("config").default(sql`'{}'::jsonb`),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
