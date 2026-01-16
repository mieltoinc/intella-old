import { pgTable, varchar, text, timestamp, jsonb, foreignKey } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { sessions } from "./sessions";

export const segments = pgTable("segments", {
  id: varchar("id", { length: 255 })
    .primaryKey()
    .default(sql`generate_prefix_obj_id('seg')`),
  sessionId: varchar("session_id", { length: 255 }).notNull(),
  parentId: varchar("parent_id", { length: 255 }),
  mode: varchar("mode", { length: 255 }).notNull(), // chat, event
  type: varchar("type", { length: 255 }).notNull(), // message, tool_call
  status: varchar("status", { length: 255 }).notNull(),
  senderId: varchar("sender_id", { length: 255 }),
  senderType: varchar("sender_type", { length: 255 }), // user, agent, system, developer
  content: text("content"),
  checksum: varchar("checksum", { length: 255 }),
  agentId: varchar("agent_id", { length: 255 }),
  modelId: varchar("model_id", { length: 255 }),
  segmentData: jsonb("segment_data").default(sql`'{}'::jsonb`),
  attachments: jsonb("attachments").default(sql`'{}'::jsonb`),
  cost: jsonb("cost").default(sql`'{}'::jsonb`),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  sessionIdFk: foreignKey({
    columns: [table.sessionId],
    foreignColumns: [sessions.id],
    name: "segments_session_id_fk",
  }),
  parentIdFk: foreignKey({
    columns: [table.parentId],
    foreignColumns: [table.id],
    name: "segments_parent_id_fk",
  }),
}));
