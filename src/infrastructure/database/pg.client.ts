import { Pool } from "pg";
import config from "../config/env.index.js";
import { logger } from "../logger/winston.index.js";

const pool = new Pool({
  connectionString: config.DATABASE_URL,
  max: config.DB_POOL_MAX,
  connectionTimeoutMillis: config.DB_CONNECTION_TIMEOUT * 1000,
});

pool.on("error", (error) => {
  logger.error("Unexpected error on idle postgres client:", error);
});

export default pool;
