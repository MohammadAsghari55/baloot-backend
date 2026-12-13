import bcrypt from "bcrypt";
import { randomUUID } from "crypto";
import pool from "../../src/infrastructure/database/pg.client.js";
import User from "../../src/domains/user/entities/user.entity.js";

function assertTestDatabase(): void {
  const url = process.env.DATABASE_URL;
  if (!url || !url.includes("baloot_test")) {
    throw new Error(
      `❌ db.helper refused: DATABASE_URL does not point to baloot_test.\n` +
        `   Current: ${url ?? "(undefined)"}`,
    );
  }
}

export async function truncateAll(): Promise<void> {
  assertTestDatabase();
  await pool.query(`
    TRUNCATE TABLE
      users,
      refresh_token,
      email_verifications,
      password_history
    RESTART IDENTITY CASCADE
  `);
}

interface CreateTestUserOptions {
  firstName?: string | null;
  lastName?: string | null;
  role?: "user" | "admin" | "super_admin";
  email?: string;
  address?: string | null;
  phoneNumber?: string | null;
  username?: string;
  password?: string;
  cardNumber?: string | null;
  birthDate?: Date | null;
  passwordChangeTry?: number;
  passwordChangeLockedUntil?: Date | null;
  wrongPasswordNumber?: number;
  wrongPasswordUntil?: Date | null;
  isProfileCompleted?: boolean;
  isEmailVerified?: boolean;
  tokenVersion?: number;
}

export interface CreatedTestUser {
  user: User;
  password: string;
}

export async function createTestUser(
  overrides: CreateTestUserOptions = {},
): Promise<CreatedTestUser> {
  assertTestDatabase();

  const id = randomUUID();
  const email = overrides.email ?? `test-${id}@example.com`;
  const username = overrides.username ?? `user-${id.slice(0, 8)}`;
  const password = overrides.password ?? "TestPass@123";

  const passwordHash = await bcrypt.hash(password, 10);

  const insertResult = await pool.query(
    `INSERT INTO users (
      id, first_name, last_name, role, email, address, phone_number,
      username, password_hash, card_number, birth_date,
      password_change_try, password_change_locked_until,
      wrong_password_number, wrong_password_until,
      is_profile_completed, is_email_verified, token_version
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
      $12, $13, $14, $15, $16, $17, $18
    ) RETURNING *`,
    [
      id,
      overrides.firstName ?? null,
      overrides.lastName ?? null,
      overrides.role ?? "user",
      email,
      overrides.address ?? null,
      overrides.phoneNumber ?? null,
      username,
      passwordHash,
      overrides.cardNumber ?? null,
      overrides.birthDate ?? null,
      overrides.passwordChangeTry ?? 0,
      overrides.passwordChangeLockedUntil ?? null,
      overrides.wrongPasswordNumber ?? 0,
      overrides.wrongPasswordUntil ?? null,
      overrides.isProfileCompleted ?? true,
      overrides.isEmailVerified ?? true,
      overrides.tokenVersion ?? 1,
    ],
  );

  await pool.query(
    `INSERT INTO password_history (id, user_id, password_hash)
     VALUES ($1, $2, $3)`,
    [randomUUID(), id, passwordHash],
  );

  return { user: User.fromDB(insertResult.rows[0]), password };
}

export async function createVerificationCode(
  userId: string,
  code: string,
  expiresInMs: number = 15 * 60 * 1000,
): Promise<void> {
  assertTestDatabase();
  const hashedCode = await bcrypt.hash(code, 10);
  await pool.query(
    `INSERT INTO email_verifications (id, user_id, hashed_code, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [randomUUID(), userId, hashedCode, new Date(Date.now() + expiresInMs)],
  );
}
