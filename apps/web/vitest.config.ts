import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Two projects, matching the server package:
 * - unit: pure logic (formats, ranking, stores, proxy, session, errors). Node, no database.
 * - integration: the web data layer against the real Begin API app (unchanged, in-process) on an
 *   isolated libSQL file database per test file, plus React Testing Library component tests
 *   (those files opt into jsdom with a `@vitest-environment jsdom` docblock).
 * End-to-end browser tests live in tests/e2e and run with Playwright (`pnpm test:e2e`).
 */
export default defineConfig({
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./src', import.meta.url)),
      '@assets': fileURLToPath(new URL('../../assest', import.meta.url)),
    },
  },
  css: { modules: { localsConvention: 'camelCaseOnly' } },
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      {
        extends: true,
        test: { name: 'integration', include: ['tests/integration/**/*.test.{ts,tsx}'] },
      },
    ],
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      // Logic modules: formats, data layer, stores and server helpers. Screens and routes are
      // covered by the component and Playwright suites, which v8 unit coverage does not measure.
      include: [
        'src/lib/**/*.ts',
        'src/features/**/*.ts',
        'src/stores/**/*.ts',
        'src/app/*.server.ts',
      ],
      exclude: ['src/**/*.d.ts', 'src/types/**', 'src/features/landing/content.ts'],
      reporter: ['text', 'json-summary', 'html'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
