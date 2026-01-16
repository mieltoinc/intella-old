import { relations } from "drizzle-orm";
import { segments } from "./segments";
import { sessions } from "./sessions";
import { files } from "./files";

export const segmentsRelations = relations(segments, ({ one, many }) => ({
  session: one(sessions, {
    fields: [segments.sessionId],
    references: [sessions.id],
  }),
  parent: one(segments, {
    fields: [segments.parentId],
    references: [segments.id],
    relationName: "parentSegment",
  }),
  children: many(segments, {
    relationName: "parentSegment",
  }),
  files: many(files),
}));
