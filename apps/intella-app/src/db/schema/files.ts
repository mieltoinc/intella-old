import { pgTable, varchar, text, timestamp, jsonb, integer, foreignKey } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { sessions } from "./sessions";
import { segments } from "./segments";

export const files = pgTable("files", {
  id: varchar("id", { length: 255 })
    .primaryKey()
    .default(sql`generate_prefix_obj_id('file')`),
  userId: varchar("user_id", { length: 255 }).notNull(),
  sessionId: varchar("session_id", { length: 255 }),
  segmentId: varchar("segment_id", { length: 255 }),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  content: text("content"),
  uri: varchar("uri", { length: 255 }), // URL or path to the file
  filePath: varchar("file_path", { length: 255 }), // Path to the file
  fileType: varchar("file_type", { length: 255 }).notNull(), // file, url, text
  mimeType: varchar("mime_type", { length: 255 }), // mime type of the file - application/pdf, application/json, text/plain, etc.
  size: integer("size"), // size of the file in bytes
  checksum: varchar("checksum", { length: 255 }), // checksum of the file
  source: varchar("source", { length: 255 }), // upload, url, raw text, generated, etc.
  fileData: jsonb("file_data").default(sql`'{}'::jsonb`),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  sessionIdFk: foreignKey({
    columns: [table.sessionId],
    foreignColumns: [sessions.id],
    name: "files_session_id_fk",
  }),
  segmentIdFk: foreignKey({
    columns: [table.segmentId],
    foreignColumns: [segments.id],
    name: "files_segment_id_fk",
  }),
}));
