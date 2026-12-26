import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import jsxA11y from 'eslint-plugin-jsx-a11y-x'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  // The course's own material and other people's projects aren't part of the app.
  globalIgnores([
    '**/dist',
    'test-results',
    'coverage',
    'data',
    '.venv',
    '.claude',
    'course',
    'community_contributions',
    'docs',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/**', 'e2e/**', '*.{js,ts}', 'frontend/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright needs a fixture's first argument written as {...}, even when it uses nothing from it.
    files: ['e2e/**'],
    rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
  },
  { rules: { complexity: ['error', 15] } },
])
