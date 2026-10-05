import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ||
        "postgresql://campusmente_dev:campusmente_password@localhost:5433/campusmente_test?schema=public",
    },
  },
});
