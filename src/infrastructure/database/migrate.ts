import pool from "./pg.client.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import DatabaseError from "../../shared/errors/database.error.js";
import AppError from "../../shared/errors/app.error.js";
import { logger } from "../logger/winston.index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigrations() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS migration_history (
        name VARCHAR(255) PRIMARY KEY,
        executed_at TIMESTAMP DEFAULT NOW()
      );
    `);

    const migrationsDir = path.join(__dirname, "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const res = await pool.query(
        `SELECT 1 FROM migration_history WHERE name = $1`,
        [file],
      );
      const alreadyExecuted = res.rowCount !== null && res.rowCount > 0;

      if (alreadyExecuted) {
        logger.info(`Skipping already executed: ${file}`);
        continue;
      }

      const fullPath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(fullPath, "utf-8");
      const upMatch = sql.match(
        /^-- UP[ \t]*\r?\n([\s\S]*?)\r?\n-- DOWN[ \t]*$/m,
      );

      if (!upMatch) {
        throw new AppError(
          "Migration file is missing UP/DOWN sections",
          500,
          "MIGRATION_FILE_INVALID",
          { publicMessage: `File: ${file}` },
        );
      }
      const upSql = upMatch[1].trim();

      logger.info(`Running: ${file}`);

      const client = await pool.connect();

      try {
        await client.query("BEGIN");

        await client.query(upSql);

        await client.query(`INSERT INTO migration_history (name) VALUES ($1)`, [
          file,
        ]);

        await client.query("COMMIT");

        logger.info(`${file} executed successfully.`);
      } catch (error) {
        await client.query("ROLLBACK");

        throw AppError.internalWithOptions("MIGRATION_EXECUTION_FAILED", {
          message: `Migration failed: ${file}`,
          cause: error,
        });
      } finally {
        client.release();
      }
    }
    logger.info("All migrations completed.");
  } catch (err) {
    if (err instanceof DatabaseError || err instanceof AppError) {
      logger.error(
        `${err.message}`,
        err.publicMessage ? ` (${err.publicMessage})` : "",
      );
    } else {
      logger.error("Unexpected error:", err);
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigrations();
