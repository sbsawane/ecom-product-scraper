import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules', 'mock-store/node_modules', 'playwright-report', 'test-results', 'output'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['mock-store/**/*.mjs'],
    languageOptions: {
      globals: { console: 'readonly', process: 'readonly', setTimeout: 'readonly', URLSearchParams: 'readonly' },
    },
  },
  {
    files: ['tests/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-conditional-in-test': 'off',
      'playwright/expect-expect': ['warn', { assertFunctionNames: ['expect'] }],
    },
  },
);
