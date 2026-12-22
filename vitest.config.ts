import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    pool: "forks",
    fileParallelism: false,
    clearMocks: true,
    restoreMocks: true,

    projects: [
      {
        test: {
          name: "unit",
          include: ["src/**/tests/**/*.unit.test.ts"],
          setupFiles: ["./test/env.setup.ts"],
          testTimeout: 10_000,
          hookTimeout: 10_000,
        },
      },
      {
        test: {
          name: "integration",
          include: ["test/integration/**/*.integration.test.ts"],
          setupFiles: ["./test/env.setup.ts"],
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      {
        test: {
          name: "e2e",
          include: ["test/e2e/**/*.e2e.test.ts"],
          setupFiles: ["./test/env.setup.ts"],
          testTimeout: 60_000,
          hookTimeout: 60_000,
        },
      },
    ],

    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.ts"],
      exclude: [
        "src/type/**",
        "src/**/Interfaces/**",
        "src/**/*.d.ts",
        "src/**/*.index.ts",
        "src/**/tests/**",
        "src/index.ts",
        "src/app.ts",
        "src/application/**/*.module.ts",
        "src/container.ts",
        "src/middleware.container.ts",
        "src/infrastructure/database/migrate.ts",
        "src/infrastructure/database/seeds/**",
        "src/infrastructure/swagger/swagger.setup.ts",
        "src/db.cleanup.ts",
        "src/shared/errors/error-codes/**",
        "src/shared/errors/error.catalogue.ts",
        "src/shared/validators/**",
        "src/middlewares/global.rate.limit.middleware.ts",
      ],
      thresholds: {
        global: {
          statements: 70,
          branches: 70,
          functions: 70,
          lines: 70,
        },
        "src/application/**/*.ts": {
          statements: 80,
          branches: 80,
          functions: 80,
          lines: 80,
        },
        "src/domains/user/services/**/*.ts": {
          statements: 90,
          branches: 90,
          functions: 90,
          lines: 90,
        },
        "src/infrastructure/services/**/*.ts": {
          statements: 85,
          branches: 85,
          functions: 85,
          lines: 85,
        },
        "src/middlewares/**/*.ts": {
          statements: 80,
          branches: 80,
          functions: 80,
          lines: 80,
        },
        "src/shared/**/*.ts": {
          statements: 80,
          branches: 80,
          functions: 80,
          lines: 80,
        },
      },
    },
  },
});
