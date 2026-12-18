import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/interfaces/http/index.ts', 'src/domain/types.ts'],
      thresholds: {
        lines: 75,
        statements: 75,
        functions: 75,
        branches: 70
      }
    }
  }
});
