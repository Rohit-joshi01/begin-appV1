import { createConfig } from '@begin/eslint-config';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  {
    ignores: [
      'build/**',
      '.react-router/**',
      'playwright-report/**',
      'test-results/**',
      'coverage/**',
    ],
  },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  reactHooks.configs.flat['recommended-latest'] ?? reactHooks.configs.flat.recommended,
  {
    files: ['src/app/**/*.{ts,tsx}'],
    rules: {
      // React Router's documented control flow is `throw redirect(...)`, which throws a Response.
      '@typescript-eslint/only-throw-error': [
        'error',
        { allow: [{ from: 'lib', name: 'Response' }] },
      ],
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      // Tests assert on elements that must exist; a failed lookup already throws.
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
];
