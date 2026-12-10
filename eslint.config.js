// ESLint flat config: type-aware TypeScript rules everywhere, React and accessibility rules for the UI,
// testing rules for the tests. Prettier owns formatting.
import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import jestDom from 'eslint-plugin-jest-dom';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import testingLibrary from 'eslint-plugin-testing-library';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['node_modules/', 'dist/', 'playwright-report/', 'test-results/']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { project: ['./tsconfig.json', './tsconfig.server.json'], tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      eqeqeq: ['error', 'smart'],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error', // Node's type stripping needs `import type`
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      // An empty string (say, a blank line in .env) should fall back too, so `||` is right for strings.
      '@typescript-eslint/prefer-nullish-coalescing': ['error', { ignorePrimitives: { string: true } }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  { files: ['**/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  {
    files: ['server/**/*.ts', 'scripts/**/*.ts', 'test/**/*.ts', '*.js', '*.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['test/ui/**/*.{ts,tsx}'],
    extends: [testingLibrary.configs['flat/react'], jestDom.configs['flat/recommended'], vitest.configs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['test/e2e/**/*.spec.ts'],
    extends: [playwright.configs['flat/recommended']],
  },
  {
    files: ['test/**'],
    rules: {
      'require-yield': 'off', // fake models that only fail or hang
      '@typescript-eslint/require-await': 'off', // and ones that have nothing to wait for
      '@typescript-eslint/no-empty-function': 'off', // silencing console output
      '@typescript-eslint/no-non-null-assertion': 'off', // a wrong assumption fails the test anyway
    },
  },
  {
    files: ['test/unit/**'],
    rules: { '@typescript-eslint/no-floating-promises': 'off' }, // node:test's test() is not meant to be awaited
  },
  prettier,
);
