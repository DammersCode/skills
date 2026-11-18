import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/**/*.test.mjs'], pool: 'forks', testTimeout: 20000, hookTimeout: 20000 },
});
