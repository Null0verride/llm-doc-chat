// ESLint flat config: TypeScript everywhere, React hooks rules for the UI, Prettier owns formatting.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['node_modules/', 'dist/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      eqeqeq: ['error', 'smart'],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error', // Node's type stripping needs `import type`
    },
  },
  {
    files: ['server/**/*.ts', 'scripts/**/*.ts', 'test/**/*.ts', 'eslint.config.js', '*.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['test/**'],
    rules: { 'require-yield': 'off' }, // fake models that only fail or hang
  },
  {
    files: ['web/**/*.{ts,tsx}', 'test/ui/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  prettier,
);
