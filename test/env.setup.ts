import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({
  path: path.resolve(process.cwd(), ".env.test"),
  override: true,
});

process.env.NODE_ENV = "test";

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl || !dbUrl.includes("baloot_test")) {
  throw new Error(
    `❌ Refusing to run tests: DATABASE_URL does not point to baloot_test.\n` +
      `   Current: ${dbUrl ?? "(undefined)"}\n` +
      `   Make sure .env.test exists and contains:\n` +
      `   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/baloot_test`,
  );
}
