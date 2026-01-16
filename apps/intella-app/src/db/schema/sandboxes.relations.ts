import { relations } from "drizzle-orm";
import { sandboxes } from "./sandboxes";
import { sessions } from "./sessions";

export const sandboxesRelations = relations(sandboxes, ({ one }) => ({
  session: one(sessions, {
    fields: [sandboxes.sessionId],
    references: [sessions.id],
  }),
}));
