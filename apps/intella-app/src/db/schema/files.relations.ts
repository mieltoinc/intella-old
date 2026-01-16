import { relations } from "drizzle-orm";
import { files } from "./files";
import { sessions } from "./sessions";
import { segments } from "./segments";

export const filesRelations = relations(files, ({ one }) => ({
  session: one(sessions, {
    fields: [files.sessionId],
    references: [sessions.id],
  }),
  segment: one(segments, {
    fields: [files.segmentId],
    references: [segments.id],
  }),
}));
