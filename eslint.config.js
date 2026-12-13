import js from '@eslint/js';
import globals from 'globals';

// App code runs straight in the browser with no build step, so its syntax is
// held to ES2019: that keeps iPads and phones back to iOS 13 / Chrome 80 working.
// Newer syntax such as ?. or ?? fails to parse here instead of failing on a tablet.
export default [
  { ignores: ['node_modules/', 'dist/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'sw.js'],
    languageOptions: { ecmaVersion: 2019, sourceType: 'module', globals: { ...globals.browser } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }], 'no-var': 'error', 'prefer-const': 'error', eqeqeq: ['error', 'smart'] }
  },
  { files: ['sw.js'], languageOptions: { sourceType: 'script', globals: { ...globals.serviceworker } } },
  {
    files: ['tests/**/*.js', 'tools/**/*.mjs', '*.config.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.node, ...globals.browser } }
  }
];
