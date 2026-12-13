import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['test/**/*.test.js'],
    passWithNoTests: true,
    server: {
      deps: {
        external: [/^node:/]
      }
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/**/*.js'],
      exclude: ['src/server.js', 'src/db/seed.js', 'src/db/migrate.js']
    }
  }
});