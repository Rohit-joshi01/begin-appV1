import { createConfig } from '@begin/eslint-config';

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    files: ['tests/**/*.ts'],
    languageOptions: {
      parserOptions: { project: './tests/tsconfig.json', projectService: false },
    },
    rules: {
      // Response bodies are parsed as untyped JSON and asserted field by field; typing every
      // fixture would add noise without catching more bugs than the assertions do.
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
];
