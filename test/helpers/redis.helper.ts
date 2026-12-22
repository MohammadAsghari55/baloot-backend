import { createClient, type RedisClientType } from "redis";
import config from "../../src/infrastructure/config/env.index.js";

let client: RedisClientType | null = null;

function assertTestRedis(): void {
  if (config.NODE_ENV !== "test") {
    throw new Error(
      `❌ redis.helper refused: NODE_ENV is "${config.NODE_ENV}", not "test".`,
    );
  }
  if (config.REDIS_DB !== 1) {
    throw new Error(
      `❌ redis.helper refused: REDIS_DB is ${config.REDIS_DB}, expected 1.`,
    );
  }
}

async function getClient(): Promise<RedisClientType> {
  if (!client) {
    const newClient = createClient({
      socket: {
        host: config.REDIS_HOST,
        port: config.REDIS_PORT,
      },
      password: config.REDIS_PASSWORD || undefined,
      database: config.REDIS_DB,
    });
    newClient.on("error", (err) => {
      console.error("[redis.helper] connection error:", err.message);
    });
    try {
      await newClient.connect();
      client = newClient;
    } catch (error) {
      await newClient.disconnect().catch(() => {});
      throw error;
    }
  }
  return client;
}

export async function flushTestDb(): Promise<void> {
  assertTestRedis();
  const c = await getClient();
  await c.flushDb();
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}

export async function getTestRedisKeys(pattern: string): Promise<string[]> {
  assertTestRedis();
  const c = await getClient();
  return await c.keys(pattern);
}
