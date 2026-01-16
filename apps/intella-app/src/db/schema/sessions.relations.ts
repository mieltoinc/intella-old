import { relations } from "drizzle-orm";
import { sessions } from "./sessions";
import { segments } from "./segments";
import { files } from "./files";
import { sandboxes } from "./sandboxes";

export const sessionsRelations = relations(sessions, ({ many }) => ({
  segments: many(segments),
  files: many(files),
  sandboxes: many(sandboxes),
}));
