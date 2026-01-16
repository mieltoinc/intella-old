import { defineConfig } from "drizzle-kit";
import dotenv from "dotenv";
dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("Missing DATABASE_URL environment variable for database connection.");
}
else {
  console.log("DATABASE_URL environment variable is set.");
  console.log(process.env.DATABASE_URL);
}

export default defineConfig({
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  schema: "./src/db/schema",
  out: "./src/db/migrations",
});